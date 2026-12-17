import { mealNumbers, type Anchor, type Entry, type MealItem, type SavedMeal, type UsualMeal } from '../engine/food';
import { forAmount, scaleItems, type Food } from '../engine/foods';
import type { Prep } from '../engine/search';
import { DEFAULT_ANCHORS } from '../engine/tuning';
import type { WeighIn } from '../engine/weight';
import { dayKey } from './day';
import { db, getMeta, newId, setMeta } from './db';
import { mealsChanged, syncReminders } from './reminders';
import { ensureDayTargets } from './targets';

/**
 * What the Eat screen, Today and the weigh-in read and write. Each entry keeps a copy of its
 * numbers, so changing a saved meal later never changes what was logged.
 */

export const anchors = () => getMeta<Anchor[]>('anchors', DEFAULT_ANCHORS.map((a) => ({ ...a })));
/** Meal times also move the phone's reminders. */
export const saveAnchors = async (a: Anchor[]) => {
  await setMeta('anchors', a);
  await syncReminders();
};

export async function entriesOn(day: string): Promise<Entry[]> {
  return ((await db.foodLog.where('day').equals(day).toArray()) as unknown as Entry[]).sort((a, b) => a.at - b.at);
}

export async function addEntry(e: Omit<Entry, 'id' | 'at'> & { at?: number }): Promise<Entry> {
  // A meal logged or marked replaces an earlier "skipped" or "don't know" for it.
  const marks = ((await db.foodLog.where('day').equals(e.day).toArray()) as unknown as Entry[]).filter((x) => x.meal === e.meal && x.kind !== 'food');
  if (marks.length) await db.foodLog.bulkDelete(marks.map((m) => m.id));
  const row: Entry = { ...e, id: newId(), at: e.at ?? Date.now() };
  await db.foodLog.put(row as never);
  // The day keeps a copy of its targets from its first entry on (§11).
  await ensureDayTargets(e.day).catch(() => undefined);
  void mealsChanged(e.day);
  return row;
}

export const saveEntry = async (e: Entry) => {
  await db.foodLog.put(e as never);
  void mealsChanged(e.day);
};
export const deleteEntry = async (id: string) => {
  const e = (await db.foodLog.get(id)) as unknown as Entry | undefined;
  await db.foodLog.delete(id);
  if (e) void mealsChanged(e.day);
};

/** Skipped or "don't know" for a meal: real information, never shown as eaten. */
export async function mark(day: string, meal: string, kind: 'skipped' | 'unknown'): Promise<Entry> {
  return addEntry({ day, meal, kind });
}

export const usualMeals = async () => (await db.usualMeals.toArray()) as unknown as UsualMeal[];
/** A usual meal's name is in its reminder ("Ate my usual"), so the phone hears about it. */
export const saveUsual = async (u: UsualMeal) => {
  await db.usualMeals.put(u as never);
  await syncReminders();
};

export const savedMeals = async () => (await db.meals.toArray()) as unknown as SavedMeal[];
export const saveMeal = (m: SavedMeal) => db.meals.put(m as never);

/** One tap on "Ate it" (§6.2): the usual meal, logged as it is. */
export async function logUsual(u: UsualMeal, day = dayKey(), items: MealItem[] = u.items, planned = false): Promise<Entry> {
  return addEntry({ day, meal: u.anchor, kind: 'food', name: u.name, items, ...mealNumbers(items), source: 'usual', mealId: u.id, ...(planned ? { planned: true } : {}) });
}

/** A saved meal into the diary. A pot is logged as my share of it, which is remembered (§6.3). */
export async function logSaved(m: SavedMeal, meal: string, day = dayKey(), o: { share?: number; planned?: boolean } = {}): Promise<Entry> {
  const share = m.pot ? (o.share ?? m.pot.usualShare ?? 1) : 1;
  await saveMeal({ ...m, uses: { ...m.uses, [meal]: (m.uses[meal] ?? 0) + 1 }, lastUsed: Date.now(), ...(m.pot ? { pot: { ...m.pot, usualShare: share } } : {}) });
  const items = share === 1 ? m.items : scaleItems(m.items, share);
  const name = share === 1 ? m.name : `${m.name}, ${Math.round(share * 100)} %`;
  return addEntry({ day, meal, kind: 'food', name, items, ...mealNumbers(items), source: 'saved', mealId: m.id, ...(o.planned ? { planned: true } : {}) });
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

// ---- Foods (§6.2–6.4) ----

export const getFood = async (id: string) => (await db.foods.get(id)) as unknown as Food | undefined;
export const saveFood = (f: Food) => db.foods.put(f as never);
export const foodByBarcode = async (code: string) => (await db.foods.where('barcode').equals(code).toArray()) as unknown as Food[];

/** Foods I logged, most recent first (§6.2 recents). */
export async function recentFoods(n = 12): Promise<Food[]> {
  return ((await db.foods.orderBy('lastUsed').reverse().limit(n * 2).toArray()) as unknown as Food[]).filter((f) => f.lastUsed).slice(0, n);
}
export const favouriteFoods = async () => ((await db.foods.toArray()) as unknown as Food[]).filter((f) => f.favourite).sort((a, b) => a.name.localeCompare(b.name));

/** Raw or cooked, remembered per food (§6.3): "Reis poliert" → cooked. */
export const prepChoices = () => getMeta<Record<string, Prep>>('prepChoice', {});
export async function rememberPrep(stem: string, prep: Prep) {
  const all = await prepChoices();
  if (all[stem] !== prep) await setMeta('prepChoice', { ...all, [stem]: prep });
}

/** After a food was used: remember the amount, count it for "my foods first". */
export async function usedFood(food: Food, g: number) {
  const stored = (await getFood(food.id)) ?? food;
  await saveFood({ ...stored, ...food, lastG: g, uses: (stored.uses ?? 0) + 1, lastUsed: Date.now() });
}

/** One food by weight, as a diary entry with a copy of its numbers. */
export async function logFood(food: Food, g: number, o: { day: string; meal: string; planned?: boolean; prep?: Prep; stem?: string }): Promise<Entry> {
  await usedFood(food, g);
  if (o.prep && o.stem) await rememberPrep(o.stem, o.prep);
  return addEntry({ day: o.day, meal: o.meal, kind: 'food', name: food.name, grams: g, foodId: food.id, ...forAmount(food.per100, g), source: 'food', ...(o.planned ? { planned: true } : {}) });
}

/** "Same as yesterday", "copy this meal / day" (§6.2): copies with their numbers, as new entries. */
export async function copyEntries(list: Entry[], day: string, meal?: string): Promise<Entry[]> {
  const out: Entry[] = [];
  for (const e of list.filter((x) => x.kind === 'food')) {
    const { id: _id, at: _at, planned: _p, ...rest } = e;
    out.push(await addEntry({ ...rest, day, meal: meal ?? e.meal, source: 'copy' }));
  }
  return out;
}

/** "Ate it" for a meal filled in ahead (§6.2 planning): now it counts. */
export async function confirmPlanned(e: Entry) {
  const { planned: _p, ...rest } = e;
  await saveEntry({ ...rest, at: Date.now() });
}

/** Several diary entries combined into one (§6.3). */
export async function combineEntries(list: Entry[], name: string): Promise<Entry | undefined> {
  const food = list.filter((e) => e.kind === 'food');
  if (food.length < 2) return undefined;
  const items: MealItem[] = food.flatMap((e) => (e.items?.length ? e.items : [{ name: e.name ?? 'Food', kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, grams: e.grams, foodId: e.foodId }]));
  const first = food[0];
  await db.foodLog.bulkDelete(food.map((e) => e.id));
  return addEntry({ day: first.day, meal: first.meal, kind: 'food', name, items, ...mealNumbers(items), estimate: food.some((e) => e.estimate) || undefined, source: 'copy', at: first.at });
}
