import { BLS_MIN_FOODS, blsColumns, blsNutrients, blsRow, type BlsColumns, type BlsRow } from '../engine/bls';
import type { SavedMeal } from '../engine/food';
import type { Food } from '../engine/foods';
import { prepare, type Index, type Searchable } from '../engine/search';
import { db, getMeta, setMeta } from './db';
import { openXlsx } from './xlsx';

/**
 * The food database on the phone (§6.4): imported once from the BLS file, kept in its own
 * table, not in backups. Plus the index that search runs on: my foods, my meals, scanned packs
 * and the database together.
 */

export interface BlsInfo {
  count: number;
  importedAt: number;
  fileName?: string;
}

export const blsInfo = () => getMeta<BlsInfo | null>('blsInfo', null);

let rows: Promise<BlsRow[]> | undefined;
/** All foods of the database, loaded once per app start. Empty until it's imported. */
export function blsFoods(): Promise<BlsRow[]> {
  rows ??= db.catalog.get('bls').then((c) => ((c as { foods?: BlsRow[] } | undefined)?.foods ?? []));
  return rows;
}

/**
 * Reads the BLS main file (BLS_4_0_Daten_2025_DE.xlsx). Finds the sheet with the food data by
 * its columns, keeps 8 values per food, and replaces any earlier import in one go.
 */
export async function importBls(file: Blob & { name?: string }, progress: (foods: number) => void): Promise<number> {
  const wb = await openXlsx(file);
  for (const sheet of wb.sheets) {
    let cols: BlsColumns | undefined;
    let looked = 0;
    const found: BlsRow[] = [];
    for await (const r of wb.rows(sheet.path)) {
      if (!cols) {
        cols = blsColumns(r);
        if (!cols && ++looked > 20) break;
        continue;
      }
      const f = blsRow(r, cols);
      if (f) {
        found.push(f);
        if (found.length % 250 === 0) progress(found.length);
      }
    }
    if (!cols) continue;
    if (found.length < BLS_MIN_FOODS) throw new Error(`Only ${found.length} foods found. Pick the main file, BLS_4_0_Daten_2025_DE.xlsx, not the code list.`);
    await db.catalog.put({ id: 'bls', version: '4.0', foods: found } as never);
    await setMeta('blsInfo', { count: found.length, importedAt: Date.now(), fileName: file.name } satisfies BlsInfo);
    rows = Promise.resolve(found);
    return found.length;
  }
  throw new Error('This isn’t the food database file. Pick BLS_4_0_Daten_2025_DE.xlsx from the download.');
}

/** A food from the database as a food row. */
export function blsFood(r: BlsRow): Food {
  return { id: `bls:${r[0]}`, source: 'bls', code: r[0], name: r[1], en: r[2] || undefined, per100: blsNutrients(r) };
}

export interface Pick extends Searchable {
  food?: Food;
  meal?: SavedMeal;
}

/** Everything search looks through, prepared. Rebuilt when the sheet opens (about 30 ms). */
export async function searchIndex(): Promise<Index<Pick>> {
  const [bls, foods, meals] = await Promise.all([blsFoods(), db.foods.toArray() as unknown as Promise<Food[]>, db.meals.toArray() as unknown as Promise<SavedMeal[]>]);
  const used = new Map(foods.map((f) => [f.id, f]));
  const items: Pick[] = [];
  const inCatalog = new Set<string>();
  for (const r of bls) {
    const id = `bls:${r[0]}`;
    inCatalog.add(id);
    const mine = used.get(id);
    items.push({ id, kind: 'bls', code: r[0], names: [r[1], r[2]], uses: mine?.uses, food: mine ? { ...blsFood(r), ...mine, per100: blsNutrients(r) } : blsFood(r) });
  }
  for (const f of foods) {
    if (inCatalog.has(f.id)) continue;
    items.push({ id: f.id, kind: f.source === 'bls' ? 'bls' : f.source === 'off' ? 'off' : 'mine', code: f.code, names: [f.brand ? `${f.name} ${f.brand}` : f.name, ...(f.en ? [f.en] : [])], uses: f.uses, food: f });
  }
  for (const m of meals) items.push({ id: `meal:${m.id}`, kind: 'meal', names: [m.name], uses: Object.values(m.uses ?? {}).reduce((s, n) => s + n, 0), meal: m });
  return prepare(items);
}

/** One food of the database by its code, if the database is on the phone. */
export async function blsByCode(code: string): Promise<Food | undefined> {
  const r = (await blsFoods()).find((x) => x[0] === code);
  return r ? blsFood(r) : undefined;
}
