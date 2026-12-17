import type { Anchor, Entry } from './food';
import { ACTIVITY_DEFAULT, ACTIVITY_FACTOR, CUT_RATE_PER_WEEK, FAT_MIN_PER_KG, KCAL_BAND, KCAL_PER_G, KCAL_PER_KG, MAX_BELOW_MAINTENANCE, MEAL_PICK_WINDOW_MIN, PROTEIN_PER_KG, ROUND_KCAL, SPREAD_MAX, TOO_LITTLE } from './tuning';

/**
 * §6.5 calorie and protein targets. Until Stage 3 brings phases: maintenance, or a simple Cut.
 * The starting estimate is a guess that real data corrects later, and the app says so.
 */

export type Activity = keyof typeof ACTIVITY_FACTOR;
export type EatingMode = 'maintain' | 'cut';

export interface Body {
  kg: number;
  heightCm: number;
  age: number;
  sex: 'male' | 'female';
  activity?: Activity;
}

export interface Targets {
  mode: EatingMode;
  /** The middle of the band, rounded to 10. */
  kcal: number;
  /** Inside the band is on target (±5 %). */
  low: number;
  high: number;
  /** A minimum: going over is fine. */
  protein: number;
  /** At least this much fat; carbs fill the rest. */
  fat: number;
  carbs: number;
  /** Resting need (Mifflin-St Jeor). Never suggested below this. */
  resting: number;
  /** What you burn in a day: resting need × activity. */
  burn: number;
  /** The lowest target ever suggested: resting need, and at most 20 % under what you burn. */
  floor: number;
  /** A Cut that had to be gentler because of the floor: it will take longer. */
  floorLimited: boolean;
  proteinPerKg: number;
}

export const round10 = (n: number) => Math.round(n / ROUND_KCAL) * ROUND_KCAL;

/** Mifflin-St Jeor: 10 × kg + 6.25 × cm − 5 × age, +5 for men, −161 for women. */
export function restingNeed(b: Body): number {
  return 10 * b.kg + 6.25 * b.heightCm - 5 * b.age + (b.sex === 'male' ? 5 : -161);
}

/** The day's targets from my body, the mode and the protein setting. */
export function dayTargets(b: Body, mode: EatingMode, opts: { proteinPerKg?: number; goalKg?: number } = {}): Targets {
  const resting = restingNeed(b);
  const burn = resting * ACTIVITY_FACTOR[b.activity ?? ACTIVITY_DEFAULT];
  const floor = Math.max(resting, burn * (1 - MAX_BELOW_MAINTENANCE));
  let kcal = burn;
  let floorLimited = false;
  if (mode === 'cut') {
    // −0.5 % of bodyweight a week.
    kcal = burn - (b.kg * CUT_RATE_PER_WEEK * KCAL_PER_KG) / 7;
    if (kcal < floor) {
      kcal = floor;
      floorLimited = true;
    }
  }
  const perKg = Math.min(PROTEIN_PER_KG.max, Math.max(PROTEIN_PER_KG.min, opts.proteinPerKg ?? (mode === 'cut' ? PROTEIN_PER_KG.cut : PROTEIN_PER_KG.other)));
  // §6.5: protein on the lower of trend weight and goal weight.
  const proteinKg = opts.goalKg !== undefined ? Math.min(b.kg, opts.goalKg) : b.kg;
  const k = round10(kcal);
  const protein = Math.round(perKg * proteinKg);
  const fat = Math.round(FAT_MIN_PER_KG * b.kg);
  const carbs = Math.max(0, Math.round((k - protein * KCAL_PER_G.protein - fat * KCAL_PER_G.fat) / KCAL_PER_G.carbs));
  return {
    mode,
    kcal: k,
    low: round10(kcal * (1 - KCAL_BAND)),
    high: round10(kcal * (1 + KCAL_BAND)),
    protein,
    fat,
    carbs,
    resting: round10(resting),
    burn: round10(burn),
    floor: round10(floor),
    floorLimited,
    proteinPerKg: perKg,
  };
}

/** The share of each meal, scaled so they add up to 100 %. */
export function shares(anchors: Anchor[]): Map<string, number> {
  const sum = anchors.reduce((s, a) => s + a.share, 0) || 1;
  return new Map(anchors.map((a) => [a.id, a.share / sum]));
}

export interface MealPlan {
  kcal: number;
  protein: number;
}

export interface DayPicture {
  /** Logged and eaten (planned meals don't count until confirmed). */
  eaten: MealPlan;
  /** Filled in ahead, not confirmed yet. */
  planned: MealPlan;
  /** What's left to the middle of the band, never below 0. */
  left: MealPlan;
  /** Meals still to come, with what each should be today. */
  ahead: (MealPlan & { anchor: Anchor; normal: MealPlan; bigger: boolean })[];
  /** More was missing than 1.5× the remaining meals can make up: "Today will come in a bit low." */
  comesInLow: boolean;
  /** Over the band: "Around 200 over today. Nothing to do." */
  over?: number;
  /** Inside the band. */
  onTarget: boolean;
}

const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * §6.1 how the day adds up at a moment: what's eaten, what's planned, and what each remaining
 * meal should be. If I ate little earlier, the rest is spread over the remaining meals, up to
 * 1.5× a normal meal; beyond that, let it go. Protein is a minimum, so it never shrinks.
 */
export function dayPicture(t: Targets, anchors: Anchor[], entries: Entry[], now: string): DayPicture {
  const sum = (es: Entry[]) => ({ kcal: es.reduce((s, e) => s + (e.kcal ?? 0), 0), protein: es.reduce((s, e) => s + (e.protein ?? 0), 0) });
  const food = entries.filter((e) => e.kind === 'food');
  const eaten = sum(food.filter((e) => !e.planned));
  const planned = sum(food.filter((e) => e.planned));
  const share = shares(anchors);
  const normal = (a: Anchor) => ({ kcal: t.kcal * (share.get(a.id) ?? 0), protein: t.protein * (share.get(a.id) ?? 0) });
  const ahead = [...anchors]
    .sort((a, b) => mins(a.time) - mins(b.time))
    .filter((a) => !entries.some((e) => e.meal === a.id) && mins(a.time) + MEAL_PICK_WINDOW_MIN >= mins(now));
  const kcalLeft = t.kcal - eaten.kcal - planned.kcal;
  const proteinLeft = t.protein - eaten.protein - planned.protein;
  const normalKcal = ahead.reduce((s, a) => s + normal(a).kcal, 0);
  const normalProtein = ahead.reduce((s, a) => s + normal(a).protein, 0);
  const fk = normalKcal ? Math.max(0, kcalLeft) / normalKcal : 0;
  const fp = normalProtein ? Math.max(1, proteinLeft / normalProtein) : 1;
  const comesInLow = ahead.length > 0 && fk > SPREAD_MAX;
  const total = eaten.kcal + planned.kcal;
  return {
    eaten,
    planned,
    left: { kcal: Math.max(0, round10(kcalLeft)), protein: Math.max(0, Math.round(proteinLeft)) },
    ahead: ahead.map((a) => {
      const n = normal(a);
      const kcal = round10(n.kcal * Math.min(fk, SPREAD_MAX));
      return { anchor: a, normal: { kcal: round10(n.kcal), protein: Math.round(n.protein) }, kcal, protein: Math.round(n.protein * Math.min(fp, SPREAD_MAX)), bigger: kcal > round10(n.kcal) };
    }),
    comesInLow,
    over: total > t.high ? round10(total - t.kcal) : undefined,
    onTarget: total >= t.low && total <= t.high,
  };
}

export interface DayIntake {
  day: string;
  complete: boolean;
  kcal: number;
  /** The target that day (from its snapshot). */
  target?: number;
  resting?: number;
}

/**
 * §6.5 eating too little: 3 complete days in a row, each more than 15 % under the target or
 * under the resting need. Not the floor itself: in a Cut the target can sit right on it.
 * `days` are the days before today, newest last. If yesterday isn't filed yet, the run may end
 * the day before.
 */
export function tooLittle(days: DayIntake[], today: string): { under: number; days: number } | undefined {
  const past = days.filter((d) => d.day < today).sort((a, b) => (a.day < b.day ? -1 : 1));
  for (const skip of [0, 1]) {
    const run = past.slice(0, past.length - skip).slice(-TOO_LITTLE.days);
    if (run.length < TOO_LITTLE.days) continue;
    const consecutive = run.every((d, i) => i === 0 || dayGap(run[i - 1].day, d.day) === 1);
    const lastIsRecent = dayGap(run[run.length - 1].day, today) <= 1 + skip;
    const under = (d: DayIntake) => d.complete && d.target !== undefined && (d.kcal < d.target * (1 - TOO_LITTLE.under) || (d.resting !== undefined && d.kcal < d.resting));
    if (consecutive && lastIsRecent && run.every(under)) {
      const gap = run.reduce((s, d) => s + (d.target! - d.kcal), 0) / run.length;
      return { under: Math.round(gap / 50) * 50, days: run.length };
    }
  }
  return undefined;
}

const dayGap = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** Where a snack fits best: the middle of the longest gap between meals, to the half hour. */
export function snackTime(anchors: Anchor[]): string {
  const t = anchors.map((a) => mins(a.time)).sort((a, b) => a - b);
  let best = { gap: -1, at: 16 * 60 + 30 };
  for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] > best.gap) best = { gap: t[i] - t[i - 1], at: (t[i] + t[i - 1]) / 2 };
  const at = Math.round(best.at / 30) * 30;
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
}

export interface DayFood {
  day: string;
  complete: boolean;
  kcal: number;
  protein: number;
  /** The day's targets, from its copy. */
  target?: number;
  proteinTarget?: number;
}

/**
 * §6.2 weekly totals, §2 "only complete days count in averages": the average of the complete
 * days, rounded like everywhere else. Nothing if no day is complete.
 */
export function weekAverage(days: DayFood[]): { kcal: number; protein: number; n: number; target?: number; proteinTarget?: number } | undefined {
  const done = days.filter((d) => d.complete);
  if (!done.length) return undefined;
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const targets = done.filter((d) => d.target !== undefined);
  return {
    kcal: round10(avg(done.map((d) => d.kcal))),
    protein: Math.round(avg(done.map((d) => d.protein))),
    n: done.length,
    target: targets.length ? round10(avg(targets.map((d) => d.target!))) : undefined,
    proteinTarget: targets.length ? Math.round(avg(targets.map((d) => d.proteinTarget ?? 0))) : undefined,
  };
}
