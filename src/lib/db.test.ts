import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { BACKUP_TABLES, openDb, SCHEMA_VERSION, SCHEMAS } from './db';
import { exportAll, importAll, parseBackup, rowCount } from './backup';

const SPEC_TABLES = `profile equipmentProfiles exercises exercisePrefs programmes sessions sets readiness
  painLogs injuries pastRecords notesThatWorked foods meals usualMeals foodLog aiUsage days pauses
  exerciseNotes weighIns measurements photos phases goals reviews changes`.split(/\s+/);

let n = 0;
const fresh = () => openDb(`test-${++n}`);

describe('database', () => {
  it('has every table from the spec (§11)', async () => {
    const d = fresh();
    await d.open();
    for (const t of SPEC_TABLES) expect(d.tables.map((x) => x.name)).toContain(t);
    d.close();
  });

  it('keeps rows when a new version is added (how future migrations work)', async () => {
    const name = `upgrade-${++n}`;
    const v1 = openDb(name);
    await v1.table('weighIns').add({ id: 'w1', day: '2026-12-16', kg: 82.4 });
    await v1.table('foodLog').add({ id: 'f1', day: '2026-12-16', meal: 'breakfast', kcal: 520 });
    v1.close();

    // A pretend next version: adds an index and changes a field on every row.
    const v2 = new Dexie(name);
    for (const [v, schema] of Object.entries(SCHEMAS)) v2.version(Number(v)).stores(schema);
    v2.version(SCHEMA_VERSION + 1)
      .stores({ weighIns: 'id, day, source' })
      .upgrade((tx) =>
        tx
          .table('weighIns')
          .toCollection()
          .modify((r) => {
            r.source = 'manual';
          }),
      );
    await v2.open();
    expect(await v2.table('weighIns').get('w1')).toEqual({ id: 'w1', day: '2026-12-16', kg: 82.4, source: 'manual' });
    expect(await v2.table('weighIns').where('source').equals('manual').count()).toBe(1);
    expect(await v2.table('foodLog').get('f1')).toMatchObject({ kcal: 520 });
    v2.close();
  });
});

describe('version 2 (Stage 2)', () => {
  it('a phone on version 1 keeps everything and gains the food database table', async () => {
    const name = `v1to2-${++n}`;
    const v1 = new Dexie(name);
    v1.version(1).stores(SCHEMAS[1]);
    await v1.table('foodLog').add({ id: 'f1', day: '2026-12-16', meal: 'lunch', kcal: 640 });
    await v1.table('meals').add({ id: 'm1', name: 'Salmon rice', items: [] });
    v1.close();
    const v2 = openDb(name);
    await v2.open();
    expect(v2.verno).toBe(2);
    expect(await v2.table('foodLog').get('f1')).toMatchObject({ kcal: 640 });
    expect(await v2.table('meals').get('m1')).toMatchObject({ name: 'Salmon rice' });
    await v2.table('catalog').put({ id: 'bls', foods: [] });
    await v2.table('foods').put({ id: 'bls:C352000', source: 'bls', name: 'Reis', lastUsed: 5 });
    expect(await v2.table('foods').orderBy('lastUsed').count()).toBe(1);
    v2.close();
  });

  it('the imported food database stays out of backups, and a restore keeps it', async () => {
    const a = fresh();
    await a.table('catalog').put({ id: 'bls', foods: [['C352000', 'Reis', 'Rice', 347]] });
    const backup = await exportAll(a);
    expect(backup.tables.catalog).toBeUndefined();
    expect(BACKUP_TABLES).not.toContain('catalog');
    await importAll(a, backup);
    expect(await a.table('catalog').get('bls')).toBeTruthy();
  });
});

describe('backup and import', () => {
  it('a backup restores everything, also into a freshly installed app', async () => {
    const a = fresh();
    await a.table('weighIns').bulkAdd([
      { id: 'w1', day: '2026-12-15', kg: 82.6 },
      { id: 'w2', day: '2026-12-16', kg: 82.4 },
    ]);
    await a.table('sets').add({ id: 's1', sessionId: 'x', exerciseId: 'bench', day: '2026-12-16', kg: 60, reps: 8, inReserve: 2 });
    await a.table('days').add({ day: '2026-12-16', status: 'complete' });
    await a.table('meta').put({ key: 'theme', value: 'system' });
    const backup = await exportAll(a, '0.1.0', 1_765_000_000_000);
    const text = JSON.stringify(backup);

    const b = fresh(); // the new phone
    await b.table('weighIns').add({ id: 'old', day: '2020-01-01', kg: 99 }); // replaced, not merged
    await importAll(b, parseBackup(text));
    for (const t of BACKUP_TABLES) {
      expect(await b.table(t).toArray(), t).toEqual(await a.table(t).toArray());
    }
    expect(rowCount(parseBackup(text))).toBe(5);
  });

  it('an import that fails halfway changes nothing', async () => {
    const d = fresh();
    await d.table('weighIns').add({ id: 'keep', day: '2026-12-16', kg: 80 });
    const bad = await exportAll(fresh());
    // `changes` is the last table: by then weighIns has already been emptied.
    bad.tables.changes = [{ id: 'dup' }, { id: 'dup' }]; // the second add fails
    await expect(importAll(d, bad)).rejects.toThrow();
    expect(await d.table('weighIns').get('keep')).toBeTruthy();
  });

  it('refuses files that aren’t a Rack backup, and says what to do', () => {
    expect(() => parseBackup('not json')).toThrow(/rack-….json/);
    expect(() => parseBackup('{"app":"japan-quest","format":1,"web":{}}')).toThrow(/isn’t a Rack backup/);
    expect(() => parseBackup('{"app":"rack","format":1,"schema":999,"tables":{}}')).toThrow(/Update the app first/);
    expect(() => parseBackup('{"app":"rack","format":1,"schema":1,"tables":{"sets":{}}}')).toThrow(/damaged/);
  });
});
