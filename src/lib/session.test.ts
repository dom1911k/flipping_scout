import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { presetGym } from '../engine/gym';
import { template } from '../engine/programme';
import { db } from './db';
import { answerReserve, current, finishSession, logSet, order, planSession, restAfter, setsOf, startSession, undoLast, type SessionRow } from './session';
import { defaultSettings, historyFor, saveGym, saveSettings } from './training';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await saveGym(presetGym(), true);
  await saveSettings({ ...defaultSettings('2027-01-04'), reentryStart: '2027-01-04', returnDay: '2027-01-04' });
});

async function doAll(s: SessionRow, answer: (kind: string, w?: number) => number | undefined) {
  for (let guard = 0; guard < 80; guard++) {
    const sets = await setsOf(s.id);
    const x = current(s, sets);
    if (!x) return s;
    const r = await logSet(s, x, { weight: x.set.weight, band: x.set.band, reps: x.set.reps, reserve: x.set.ask ? undefined : undefined });
    s = r.session;
    if (x.set.ask) s = (await answerReserve(s, r.row, answer(x.set.kind, x.set.weight) ?? 3)).session;
  }
  throw new Error('never finished');
}

describe('a whole first session (Upper A, Re-entry week 1)', () => {
  it('calibrates the bench, saves every set, and the next time builds on it', async () => {
    vi.setSystemTime(new Date('2027-01-04T18:00:00'));
    let s = await planSession(template('upper-a')!, 'full');
    await startSession(s);
    const bench = s.items[0];
    expect(bench.exerciseId).toBe('bench');
    expect(bench.mode).toBe('calibrate');
    expect(bench.safety).toBe(true);

    // Calibration: easy until 32.5 kg, then 4 left.
    s = await doAll(s, (kind, w) => (kind === 'calibration' ? ((w ?? 0) >= 32.5 ? 4 : 5) : 4));
    const sets = await setsOf(s.id);
    const benchSets = sets.filter((x) => x.exerciseId === 'bench');
    expect(benchSets.filter((x) => x.kind === 'calibration').map((x) => x.weight)).toEqual([12.5, 17.5, 22.5, 27.5, 35]);
    expect(benchSets.filter((x) => x.kind === 'work')).toHaveLength(1); // the last calibration set counted as work set 1
    const done = await finishSession(s);
    expect(done.status).toBe('done');

    // Next Upper A, three days later (still week 1): same range, reached 8 with 4 left → +2.5.
    vi.setSystemTime(new Date('2027-01-08T18:00:00'));
    const h = await historyFor('bench');
    expect(h).toHaveLength(1);
    const next = await planSession(template('upper-a')!, 'full');
    expect(next.items[0].mode).toBe('normal');
    expect(next.items[0].sets.filter((x) => x.kind === 'work')[0].weight).toBe(35);
    vi.useRealTimers();
  });

  it('a superset alternates and rests after the pair', async () => {
    vi.setSystemTime(new Date('2027-01-04T18:00:00'));
    const s = await planSession(template('upper-a')!, 'full');
    const seq = order(s, []);
    const pairBlock = s.items.filter((i) => i.block === 2);
    expect(pairBlock).toHaveLength(2);
    const pairSeq = seq.filter((x) => x.item.block === 2 && x.set.kind !== 'warmup').map((x) => x.item.key);
    expect(pairSeq[0]).toBe(pairBlock[0].key);
    expect(pairSeq[1]).toBe(pairBlock[1].key);
    expect(pairSeq[2]).toBe(pairBlock[0].key);
    const first = seq.find((x) => x.item.key === pairBlock[0].key && x.set.kind !== 'warmup')!;
    expect(restAfter(s, [], first)).toBe(0);
    const second = seq.find((x) => x.item.key === pairBlock[1].key && x.set.kind !== 'warmup')!;
    expect(restAfter(s, [], second)).toBe(90);
    vi.useRealTimers();
  });

  it('Short keeps the main lift and one pair; Minimum the main lift', async () => {
    vi.setSystemTime(new Date('2027-01-04T18:00:00'));
    const s = await planSession(template('upper-a')!, 'short');
    const keys = new Set(order(s, []).map((x) => x.item.exerciseId));
    expect(keys.has('bench')).toBe(true);
    expect(keys.size).toBe(3);
    const m = await planSession(template('upper-a')!, 'minimum');
    expect(new Set(order(m, []).map((x) => x.item.exerciseId))).toEqual(new Set(['bench']));
    vi.useRealTimers();
  });

  it('undo takes the set back, and what it changed in the plan', async () => {
    vi.setSystemTime(new Date('2027-01-04T18:00:00'));
    let s = await planSession(template('upper-a')!, 'full');
    await startSession(s);
    const x = current(s, [])!;
    const r = await logSet(s, x, { weight: 12.5, reps: 8 });
    s = (await answerReserve(r.session, r.row, 5)).session;
    expect(s.items[0].sets.length).toBe(2); // the next calibration set was added
    s = (await undoLast(s))!;
    expect(await setsOf(s.id)).toHaveLength(0);
    expect(s.items[0].sets.length).toBe(1);
    vi.useRealTimers();
  });

  it('a set is saved the moment it is tapped', async () => {
    vi.setSystemTime(new Date('2027-01-04T18:00:00'));
    const s = await planSession(template('upper-a')!, 'full');
    await startSession(s);
    await logSet(s, current(s, [])!, { weight: 12.5, reps: 8 });
    expect(await db.sets.count()).toBe(1);
    vi.useRealTimers();
  });
});
