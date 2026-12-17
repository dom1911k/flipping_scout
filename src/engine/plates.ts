import { PLATE_CHANGE_WITHIN_KG } from './tuning';
import type { Dumbbells, Gym } from './types';

/**
 * What weights can be loaded, and how the plates go on and off (§5.4 rules 1, 5, 11, 12; §5.7).
 *
 * A barbell's weight is the bar plus the same plates on each side. Plates sit on the sleeve
 * from the inside out, heaviest inside. A change of weight is counted the way it happens in
 * the gym: take plates off from the outside until what's left fits the new weight, then put
 * the missing ones on. "Fewest plates moved" counts one side.
 */

/** Plates on one side of the bar, inside first. */
export type Sleeve = number[];

/** Kilos with two decimals at most, so 0.1 + 0.2 never ends up as 0.30000000000000004. */
export const kg = (n: number) => Math.round(n * 100) / 100;
const EPS = 0.001;

/** Every set of plates one side can hold, as plate lists sorted heaviest first. */
function sideOptions(gym: Gym): Sleeve[] {
  const kinds = [...gym.plates].filter((p) => p.pairs > 0 && p.kg > 0).sort((a, b) => b.kg - a.kg);
  let out: Sleeve[] = [[]];
  for (const p of kinds) {
    const next: Sleeve[] = [];
    for (const s of out) for (let n = 0; n <= p.pairs; n++) next.push([...s, ...Array(n).fill(p.kg)]);
    out = next;
    if (out.length > 20000) break; // a gym with dozens of plates still answers quickly
  }
  return out;
}

const sum = (s: number[]) => kg(s.reduce((a, b) => a + b, 0));

/** a < b, comparing the first number, then the next on a tie, and so on. */
export function lexLess(a: number[], b: number[]): boolean {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x < y - EPS) return true;
    if (x > y + EPS) return false;
  }
  return false;
}

/** All barbell weights you can load, lightest first (the empty bar included). */
export function barbellLoads(gym: Gym): number[] {
  const set = new Set(sideOptions(gym).map((s) => kg(gym.bar + 2 * sum(s))));
  return [...set].sort((a, b) => a - b);
}

/** All weights in each hand, lightest first. */
export function dumbbellLoads(d: Dumbbells): number[] {
  if (d.kind === 'none') return [];
  if (d.kind === 'fixed') return [...new Set(d.weights.map(kg))].sort((a, b) => a - b);
  const out: number[] = [];
  for (let w = d.min; w <= d.max + EPS; w += d.step) out.push(kg(w));
  return out;
}

/** The loadable weights for a kind of load, lightest first. Empty for bands and bodyweight. */
export function loadsFor(gym: Gym, load: 'barbell' | 'dumbbell'): number[] {
  return load === 'barbell' ? (gym.barbell ? barbellLoads(gym) : []) : dumbbellLoads(gym.dumbbells);
}

/** The heaviest loadable weight at or below w; the lightest one if w is below all of them. */
export function roundDown(loads: number[], w: number): number {
  let best = loads[0];
  for (const l of loads) if (l <= w + EPS) best = l;
  return best;
}

/** The loadable weight closest to w (the lighter one on a tie). */
export function nearest(loads: number[], w: number): number {
  let best = loads[0];
  for (const l of loads) if (Math.abs(l - w) < Math.abs(best - w) - EPS) best = l;
  return best;
}

/** n steps up from w: the n-th loadable weight above it. Stays at the top if there's nothing heavier. */
export function stepUp(loads: number[], w: number, n = 1): number {
  const above = loads.filter((l) => l > w + EPS);
  return above.length ? above[Math.min(n, above.length) - 1] : (loads[loads.length - 1] ?? w);
}

/** One step down from w. Stays at the bottom. */
export function stepDown(loads: number[], w: number): number {
  const below = loads.filter((l) => l < w - EPS);
  return below.length ? below[below.length - 1] : (loads[0] ?? w);
}

/** The smallest step up from w (rule 1), or 0 when nothing heavier can be loaded. */
export function stepSize(loads: number[], w: number): number {
  const up = stepUp(loads, w);
  return up > w + EPS ? kg(up - w) : 0;
}

// ---- Plates on the sleeve ----

export interface PlateChange {
  /** One side, outside first: what comes off. */
  off: number[];
  /** One side, in the order they go on. */
  on: number[];
  /** The sleeve afterwards, inside first. */
  sleeve: Sleeve;
  /** Plates moved on one side (off + on). */
  moves: number;
}

/** Is `part` (a multiset) contained in `whole`? */
function contains(whole: number[], part: number[]): boolean {
  const left = [...whole];
  for (const p of part) {
    const i = left.findIndex((x) => Math.abs(x - p) < EPS);
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
}

function minus(whole: number[], part: number[]): number[] {
  const left = [...whole];
  for (const p of part) left.splice(left.findIndex((x) => Math.abs(x - p) < EPS), 1);
  return left;
}

/**
 * Every way to get from the plates on the sleeve now to a total weight, one per set of plates
 * that makes it: keep as many plates from the inside as that set allows, take the rest off, put
 * what's missing on (heaviest first). Plates may end up lighter-inside when that saves moves.
 */
export function changeOptions(gym: Gym, from: Sleeve, total: number): PlateChange[] {
  const perSide = kg((total - gym.bar) / 2);
  if (perSide < -EPS) return [];
  const out: PlateChange[] = [];
  for (const option of sideOptions(gym)) {
    if (Math.abs(sum(option) - perSide) > EPS) continue;
    let keep = 0;
    while (keep < from.length && contains(option, from.slice(0, keep + 1))) keep++;
    const kept = from.slice(0, keep);
    const on = minus(option, kept).sort((a, b) => b - a);
    const off = from.slice(keep).reverse();
    out.push({ off, on, sleeve: [...kept, ...on], moves: off.length + on.length });
  }
  return out;
}

/** Fewest plates moved, then fewest plates on the bar, then heavier plates inside. */
const changeKey = (c: PlateChange) => [c.moves, c.sleeve.length, ...c.sleeve.map((p) => -p)];

/** The best way to a weight from the plates on now (see changeOptions). Null if it can't be loaded. */
export function changeTo(gym: Gym, from: Sleeve, total: number): PlateChange | null {
  let best: PlateChange | null = null;
  for (const c of changeOptions(gym, from, total)) if (!best || lexLess(changeKey(c), changeKey(best))) best = c;
  return best;
}

/** From one sleeve to a planned one: what comes off (outside first) and goes on. */
export function changeBetween(from: Sleeve, to: Sleeve): PlateChange {
  let keep = 0;
  while (keep < from.length && keep < to.length && Math.abs(from[keep] - to[keep]) < EPS) keep++;
  const off = from.slice(keep).reverse();
  const on = to.slice(keep);
  return { off, on, sleeve: [...to], moves: off.length + on.length };
}

/** The plates for a weight loaded onto an empty bar: heaviest inside, fewest plates. */
export const sleeveFor = (gym: Gym, total: number): Sleeve | null => changeTo(gym, [], total)?.sleeve ?? null;

/** Where the plates are after a run of barbell weights, starting from an empty bar. */
export function sleeveAfter(gym: Gym, weights: number[]): Sleeve {
  let s: Sleeve = [];
  for (const w of weights) s = changeTo(gym, s, w)?.sleeve ?? s;
  return s;
}

/**
 * §5.4 rule 12: a weight that was worked out rather than earned. From the loadable weights
 * within 2.5 kg of it, the one with the fewest plates moved from the set before; on a tie the
 * closer one, then the lighter. `max` is a cap it may never go above (rule 11), `min` a floor.
 * Without plates in play (dumbbells) it is simply the nearest loadable weight.
 */
export function pickWorkedOut(
  gym: Gym,
  load: 'barbell' | 'dumbbell',
  target: number,
  o: { from?: Sleeve; max?: number; min?: number } = {},
): number {
  const loads = loadsFor(gym, load);
  if (!loads.length) return kg(target);
  const max = o.max ?? Infinity;
  const min = o.min ?? -Infinity;
  const ok = (l: number) => l <= max + EPS && l >= min - EPS;
  if (load === 'dumbbell') {
    const inside = loads.filter(ok);
    return inside.length ? nearest(inside, target) : roundDown(loads, Math.min(target, max));
  }
  const near = loads.filter((l) => Math.abs(l - target) <= PLATE_CHANGE_WITHIN_KG + EPS && ok(l));
  if (!near.length) {
    const inside = loads.filter(ok);
    return inside.length ? nearest(inside, target) : roundDown(loads, Math.min(target, max));
  }
  const from = o.from ?? [];
  let best = near[0];
  let bestKey = [Infinity, Infinity, Infinity];
  for (const l of near) {
    const key = [changeTo(gym, from, l)?.moves ?? 99, Math.abs(l - target), l];
    if (lexLess(key, bestKey)) {
      best = l;
      bestKey = key;
    }
  }
  return best;
}

/** "Add 2.5 kg on each side", "Take off 5, put on 2.5", "Empty bar" … for the plate helper. */
export function describeChange(c: PlateChange, wasEmpty: boolean): string {
  const list = (p: number[]) => p.map((x) => String(x)).join(' + ');
  if (!c.sleeve.length) return c.moves ? 'Take everything off: empty bar' : 'Empty bar';
  if (!c.moves) return 'Same plates';
  if (!c.off.length) return `${wasEmpty ? 'Load' : 'Add'} ${list(c.on)} kg on each side`;
  if (!c.on.length) return `Take off ${list(c.off)} kg on each side`;
  return `Take off ${list(c.off)}, put on ${list(c.on)} kg, each side`;
}
