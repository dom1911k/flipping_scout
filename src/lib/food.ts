import { mealNumbers, type Anchor, type Entry, type MealItem, type SavedMeal, type UsualMeal } from '../engine/food';
import { DEFAULT_ANCHORS } from '../engine/tuning';
import type { WeighIn } from '../engine/weight';
import { dayKey } from './day';
import { db, getMeta, newId, setMeta } from './db';

/**
 * What the Eat screen, Today and the weigh-in read and write. Each entry keeps a copy of its
 * numbers, so changing a saved meal later never changes what was logged.
 */

export const anchors = () => getMeta<Anchor[]>('anchors', DEFAULT_ANCHORS.map((a) => ({ ...a })));
export const saveAnchors = (a: Anchor[]) => setMeta('anchors', a);

export async function entriesOn(day: string): Promise<Entry[]> {
  return ((await db.foodLog.where('day').equals(day).toArray()) as unknown as Entry[]).sort((a, b) => a.at - b.at);
}

export async function addEntry(e: Omit<Entry, 'id' | 'at'> & { at?: number }): Promise<Entry> {
  // A meal logged or marked replaces an earlier "skipped" or "don't know" for it.
  const marks = ((await db.foodLog.where('day').equals(e.day).toArray()) as unknown as Entry[]).filter((x) => x.meal === e.meal && x.kind !== 'food');
  if (marks.length) await db.foodLog.bulkDelete(marks.map((m) => m.id));
  const row: Entry = { ...e, id: newId(), at: e.at ?? Date.now() };
  await db.foodLog.put(row as never);
  return row;
}

export const saveEntry = (e: Entry) => db.foodLog.put(e as never);
export const deleteEntry = (id: string) => db.foodLog.delete(id);

/** Skipped or "don't know" for a meal: real information, never shown as eaten. */
export async function mark(day: string, meal: string, kind: 'skipped' | 'unknown'): Promise<Entry> {
  return addEntry({ day, meal, kind });
}

export const usualMeals = async () => (await db.usualMeals.toArray()) as unknown as UsualMeal[];
export const saveUsual = (u: UsualMeal) => db.usualMeals.put(u as never);

export const savedMeals = async () => (await db.meals.toArray()) as unknown as SavedMeal[];
export const saveMeal = (m: SavedMeal) => db.meals.put(m as never);

/** One tap on "Ate it" (§6.2): the usual meal, logged as it is. */
export async function logUsual(u: UsualMeal, day = dayKey(), items: MealItem[] = u.items): Promise<Entry> {
  return addEntry({ day, meal: u.anchor, kind: 'food', name: u.name, items, ...mealNumbers(items), source: 'usual', mealId: u.id });
}

export async function logSaved(m: SavedMeal, meal: string, day = dayKey()): Promise<Entry> {
  await saveMeal({ ...m, uses: { ...m.uses, [meal]: (m.uses[meal] ?? 0) + 1 }, lastUsed: Date.now() });
  return addEntry({ day, meal, kind: 'food', name: m.name, items: m.items, ...mealNumbers(m.items), source: 'saved', mealId: m.id });
}

// ---- Weigh-ins (§7) ----

export interface WeighInRow extends WeighIn {
  id: string;
  at: number;
}

export async function weighIns(): Promise<WeighInRow[]> {
  return ((await db.weighIns.toArray()) as unknown as WeighInRow[]).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at));
}

/** One weigh-in per day: a second one that day replaces the first. */
export async function saveWeighIn(day: string, kg: number) {
  const same = (await db.weighIns.where('day').equals(day).toArray()).map((r) => r.id);
  await db.transaction('rw', db.weighIns, async () => {
    await db.weighIns.bulkDelete(same);
    await db.weighIns.put({ id: newId(), day, at: Date.now(), kg } as never);
  });
}
