import { MEAL_PICK_WINDOW_MIN, ROUGH_KCAL, ROUGH_PROTEIN_G } from './tuning';

/**
 * §6.1, §6.2 Stage 1b: meals at regular times, what's logged, and whether a day is complete.
 * No calorie targets yet: those come in Stage 2.
 */

export interface Anchor {
  id: string;
  name: string;
  /** "09:00" */
  time: string;
  /** Share of the day's food, for the targets in Stage 2. */
  share: number;
  /** Breakfast, lunch and dinner by default: a day is complete when these are logged or skipped. */
  main: boolean;
}

/** The slot for snacks, drinks and alcohol (§6.1). */
export const BETWEEN = 'between';

/** Carbs and fat travel along, one tap away (§6.5); only calories and protein are shown up front. */
export interface Macros {
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface MealItem extends Macros {
  name: string;
  /** Weighed items: the grams (or ml), the food they came from, and its numbers per 100 g. */
  grams?: number;
  foodId?: string;
  per100?: Macros;
  /** "raw/dry" or "cooked" (§6.3). */
  prep?: 'raw' | 'cooked';
}

export type EntryKind = 'food' | 'skipped' | 'unknown';

export interface Entry {
  id: string;
  day: string;
  /** An anchor id, or "between". */
  meal: string;
  at: number;
  kind: EntryKind;
  name?: string;
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  /** A rough guess, shown with a small "~" (§6.2). */
  estimate?: boolean;
  items?: MealItem[];
  /** Where it came from: usual meal, saved meal, rough guess, plain numbers, a food, a copy. */
  source?: 'usual' | 'saved' | 'rough' | 'numbers' | 'copy' | 'food';
  mealId?: string;
  /** One food by weight: how much, and which food. */
  grams?: number;
  foodId?: string;
  /** Filled in ahead (§6.2 planning): counts as missing until confirmed with one tap. */
  planned?: boolean;
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

/** §6.2: the + button picks the meal from the time of day and never asks first. */
export function mealAt(anchors: Anchor[], hhmm: string): string {
  const t = minutes(hhmm);
  let best: { id: string; d: number } | undefined;
  for (const a of anchors) {
    const d = Math.abs(minutes(a.time) - t);
    if (!best || d < best.d) best = { id: a.id, d };
  }
  return best && best.d <= MEAL_PICK_WINDOW_MIN ? best.id : BETWEEN;
}

/** The next meal from now: the first anchor whose time hasn't passed by more than the window. */
export function nextMeal(anchors: Anchor[], hhmm: string, logged: Set<string>): Anchor | undefined {
  const t = minutes(hhmm);
  return [...anchors].sort((a, b) => minutes(a.time) - minutes(b.time)).find((a) => !logged.has(a.id) && minutes(a.time) + MEAL_PICK_WINDOW_MIN >= t);
}

export interface Totals {
  kcal: number;
  protein: number;
  /** Some of it is a rough guess. */
  estimate: boolean;
  /** Entries without a number for this (never counted as 0 behind your back). */
  missingKcal: number;
}

/** What was eaten. Planned meals don't count until they're confirmed. */
export function totals(entries: Entry[]): Totals {
  const food = entries.filter((e) => e.kind === 'food' && !e.planned);
  return {
    kcal: food.reduce((s, e) => s + (e.kcal ?? 0), 0),
    protein: food.reduce((s, e) => s + (e.protein ?? 0), 0),
    estimate: food.some((e) => e.estimate),
    missingKcal: food.filter((e) => e.kcal === undefined).length,
  };
}

export type DayStatus = 'complete' | 'partial' | 'open' | 'not-tracked';

/**
 * §6.2: the app works out whether a day is complete. Complete: every main meal logged or marked
 * as skipped. "Don't know" makes it partial. No entries at all: not tracked. Otherwise still
 * open, with the main meals that are missing. Only complete days count in averages.
 */
export function dayStatus(anchors: Anchor[], all: Entry[]): { status: DayStatus; missing: Anchor[] } {
  // Planned meals I haven't confirmed count as missing (§6.2).
  const entries = all.filter((e) => !e.planned);
  if (!entries.length) return { status: 'not-tracked', missing: anchors.filter((a) => a.main) };
  const missing = anchors.filter((a) => a.main && !entries.some((e) => e.meal === a.id));
  if (entries.some((e) => e.kind === 'unknown')) return { status: 'partial', missing };
  return { status: missing.length ? 'open' : 'complete', missing };
}

/** §6.2: a day yesterday with one or two main meals missing gets one card the next morning. */
export function askAboutYesterday(anchors: Anchor[], entries: Entry[]): Anchor[] {
  const { status, missing } = dayStatus(anchors, entries);
  return status === 'open' && missing.length <= 2 ? missing : [];
}

export type PlateSize = keyof typeof ROUGH_KCAL;
export type ProteinLevel = keyof typeof ROUGH_PROTEIN_G;

/** §6.2 rough guess: small / normal / big plate and protein low / medium / high. */
export function roughGuess(size: PlateSize, protein: ProteinLevel): { kcal: number; protein: number } {
  return { kcal: ROUGH_KCAL[size], protein: ROUGH_PROTEIN_G[protein] };
}

export interface UsualMeal {
  id: string;
  anchor: string;
  /** A different one for Saturday and Sunday. */
  weekend: boolean;
  name: string;
  items: MealItem[];
}

/** Sum of a meal's items. Unknown numbers stay unknown. */
export function mealNumbers(items: MealItem[]): Macros {
  const sum = (k: keyof Macros) => (items.some((i) => i[k] !== undefined) ? Math.round(items.reduce((s, i) => s + (i[k] ?? 0), 0) * 10) / 10 : undefined);
  const out: Macros = { kcal: sum('kcal'), protein: sum('protein') };
  // Carbs and fat only when every item has them, so a sum is never quietly too low.
  if (items.length && items.every((i) => i.carbs !== undefined)) out.carbs = sum('carbs');
  if (items.length && items.every((i) => i.fat !== undefined)) out.fat = sum('fat');
  if (out.kcal !== undefined) out.kcal = Math.round(out.kcal);
  return out;
}

/** Saturday or Sunday (weeks start Monday). */
export const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());

/** The usual meal for a meal on a day: the weekend one on Saturday and Sunday, if there is one. */
export function usualFor(usuals: UsualMeal[], anchor: string, day: string): UsualMeal | undefined {
  const mine = usuals.filter((u) => u.anchor === anchor);
  return (isWeekend(day) && mine.find((u) => u.weekend)) || mine.find((u) => !u.weekend) || undefined;
}

export interface SavedMeal {
  id: string;
  name: string;
  items: MealItem[];
  /** How often it was logged at each meal, to sort by what I usually eat at this time. */
  uses: Record<string, number>;
  lastUsed?: number;
  /**
   * §6.3 a pot I cook for two or three: the items are the whole pot, and each time I log my
   * portion (servings, plate weight, or a share). `usualShare` is remembered and offered first.
   */
  pot?: { potG?: number; servings?: number; usualShare?: number };
  /** Started from one of the empty templates (§6.3), not filled in yet. */
  template?: boolean;
}

/** §6.2 "My meals, sorted by what I usually eat at this time". */
export function sortSaved(meals: SavedMeal[], meal: string): SavedMeal[] {
  return [...meals].sort((a, b) => (b.uses[meal] ?? 0) - (a.uses[meal] ?? 0) || (b.lastUsed ?? 0) - (a.lastUsed ?? 0) || a.name.localeCompare(b.name));
}

/** "Really?" for food (§10.4). */
export const reallyFood = (kcal?: number, protein?: number, limits = { kcal: 3000, protein: 200 }) => (kcal ?? 0) > limits.kcal || (protein ?? 0) > limits.protein;
