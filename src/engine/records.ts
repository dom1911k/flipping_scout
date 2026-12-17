import { estimatedMax } from './strength';
import type { ExerciseHistory, LoggedSet, PastRecord } from './types';

/**
 * §5.5, §9: any set can be a record, and the app notices by itself. Two kinds: all-time (old
 * records included) and since my return (only what's logged in Rack). Compared by estimated max,
 * so 50 × 8 can beat 55 × 3.
 */

export interface Best {
  max: number;
  weight: number;
  reps: number;
  day?: string;
  /** From an earlier record I added. */
  old?: PastRecord;
}

const better = (a: Best | undefined, b: Best) => !a || b.max > a.max + 0.01;

function bestIn(history: ExerciseHistory[]): Best | undefined {
  let best: Best | undefined;
  for (const h of history) {
    if (h.light) continue;
    for (const s of h.sets) {
      if (s.kind === 'warmup' || s.weight === undefined) continue;
      const max = estimatedMax(s.weight, s.reps, s.reserve);
      if (max !== undefined && better(best, { max, weight: s.weight, reps: s.reps })) best = { max, weight: s.weight, reps: s.reps, day: h.day };
    }
  }
  return best;
}

export function bests(history: ExerciseHistory[], old: PastRecord[]): { allTime?: Best; sinceReturn?: Best } {
  const sinceReturn = bestIn(history);
  let allTime = sinceReturn;
  for (const r of old) {
    const max = estimatedMax(r.weight, r.reps);
    if (max !== undefined && better(allTime, { max, weight: r.weight, reps: r.reps })) allTime = { max, weight: r.weight, reps: r.reps, old: r };
  }
  return { allTime, sinceReturn };
}

export interface NewRecord {
  set: LoggedSet;
  kind: 'all-time' | 'since-return';
  /** The best it beat, if there was one. */
  previous?: Best;
}

/** Records set in today's sets, compared with everything before today. One per exercise, the best set. */
export function recordsIn(today: LoggedSet[], before: ExerciseHistory[], old: PastRecord[]): NewRecord | undefined {
  const { allTime, sinceReturn } = bests(before, old);
  let top: { set: LoggedSet; max: number } | undefined;
  for (const s of today) {
    if (s.kind === 'warmup' || s.weight === undefined) continue;
    const max = estimatedMax(s.weight, s.reps, s.reserve);
    if (max !== undefined && (!top || max > top.max)) top = { set: s, max };
  }
  if (!top) return undefined;
  // The very first time a lift is done there's nothing to beat: that's not a record yet.
  if (!sinceReturn && !allTime) return undefined;
  // "All-time" only once old records are in: without them the app can't know about the stronger years.
  if (old.length && allTime && top.max > allTime.max + 0.01) return { set: top.set, kind: 'all-time', previous: allTime };
  if (sinceReturn && top.max > sinceReturn.max + 0.01) return { set: top.set, kind: 'since-return', previous: sinceReturn };
  return undefined;
}

/** "82 % of your best" (§9), when there is an old best to compare with. */
export function shareOfBest(current: number | undefined, best: Best | undefined): number | undefined {
  if (current === undefined || !best) return undefined;
  return Math.round((current / best.max) * 100);
}
