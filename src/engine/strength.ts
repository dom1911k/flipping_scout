import { E1RM_DIVISOR, E1RM_MAX_REPS_PLUS_RESERVE, FIRST_GUESS_SHARE, LEVEL_SESSIONS } from './tuning';
import type { ExerciseHistory, LoggedSet, PastRecord } from './types';

/** How long ago I last trained regularly (§4 step 3). */
export type Layoff = 'under4w' | 'w4to8' | 'm2to6' | 'longer';

/**
 * §5.3 estimated max: weight × (1 + (reps + reserve) / 30), only when reps + reserve ≤ 12.
 * A reserve of 5 means "5+". Without a reserve (an old record from memory) it counts as 0.
 */
export function estimatedMax(weight: number | undefined, reps: number, reserve = 0): number | undefined {
  if (weight === undefined || weight <= 0 || reps <= 0) return undefined;
  if (reps + reserve > E1RM_MAX_REPS_PLUS_RESERVE) return undefined;
  return weight * (1 + (reps + reserve) / E1RM_DIVISOR);
}

/** The weight that should give `reps` with `reserve` left, from an estimated max. */
export const weightFor = (max: number, reps: number, reserve: number) => max / (1 + (reps + reserve) / E1RM_DIVISOR);

/**
 * The best estimated max among one exercise's sets from one session, in the order done (warm-ups
 * don't count). Only some sets get the question, so:
 * - A set without an answer had at least as many left as a later answered set with the same or
 *   more weight and as many reps or more: tiredness only adds up. Without any such answer it
 *   counts as 0 left, the careful side. (Counting every unasked set as 0 left made the estimate
 *   drop whenever the rep range went down, though nothing got weaker.)
 * - When "5+" or that rule would pass the formula's limit of 12, it counts as exactly 12: still
 *   on the careful side, and the set isn't lost.
 */
export function bestOf(sets: LoggedSet[]): number | undefined {
  let best: number | undefined;
  sets.forEach((s, i) => {
    if (s.kind === 'warmup' || s.reps > E1RM_MAX_REPS_PLUS_RESERVE) return;
    let left = s.reserve;
    if (left === undefined)
      for (const l of sets.slice(i + 1))
        if (l.kind !== 'warmup' && l.reserve !== undefined && (l.weight ?? 0) >= (s.weight ?? 0) && l.reps >= s.reps) left = Math.min(left ?? Infinity, l.reserve);
    const m = estimatedMax(s.weight, s.reps, Math.min(left ?? 0, E1RM_MAX_REPS_PLUS_RESERVE - s.reps));
    if (m !== undefined && (best === undefined || m > best)) best = m;
  });
  return best;
}

/**
 * §5.3 current level: the average of the best set from the last 3 times I did the lift, any
 * role, only with real weights. Undefined when no session has a usable set.
 */
export function currentLevel(history: ExerciseHistory[]): number | undefined {
  const bests = [...history]
    .filter((h) => !h.light)
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .map((h) => bestOf(h.sets))
    .filter((m): m is number => m !== undefined)
    .slice(0, LEVEL_SESSIONS);
  return bests.length ? bests.reduce((a, b) => a + b, 0) / bests.length : undefined;
}

/** The best estimated max among old records for a lift. */
export function bestRecord(records: PastRecord[]): number | undefined {
  let best: number | undefined;
  for (const r of records) {
    const m = estimatedMax(r.weight, r.reps);
    if (m !== undefined && (best === undefined || m > best)) best = m;
  }
  return best;
}

/**
 * §5.3 first guess for a set of 8: a share of the old best estimated max, by how long ago I
 * last trained. Never today's weight by itself: calibration starts below it.
 */
export function firstGuess(oldBest: number, layoff: Layoff): number {
  const share = layoff === 'under4w' ? FIRST_GUESS_SHARE.under4w : layoff === 'w4to8' ? FIRST_GUESS_SHARE.w4to8 : FIRST_GUESS_SHARE.longer;
  return oldBest * share;
}
