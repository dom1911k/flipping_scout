import { REALLY_WEIGHT_JUMP_KG, TREND_DAYS, TREND_MIN_WEIGH_INS, WATER_JUMP_KG } from './tuning';
import { daysBetween } from '../lib/day';

/**
 * §7 weigh-ins and the trend. The trend is what counts: it moves towards each new weight by
 * 1 − e^(−days since the last weigh-in / 10), so one salty dinner barely moves it.
 */

export interface WeighIn {
  day: string;
  kg: number;
}

export interface TrendPoint extends WeighIn {
  trend: number;
}

/** The smoothed trend at every weigh-in, oldest first. One weigh-in per day: the last one counts. */
export function trend(weighIns: WeighIn[]): TrendPoint[] {
  const byDay = new Map<string, number>();
  for (const w of [...weighIns].sort((a, b) => (a.day < b.day ? -1 : 1))) byDay.set(w.day, w.kg);
  const out: TrendPoint[] = [];
  for (const [day, kg] of [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const prev = out[out.length - 1];
    const t = prev ? prev.trend + (kg - prev.trend) * (1 - Math.exp(-daysBetween(prev.day, day) / TREND_DAYS)) : kg;
    out.push({ day, kg, trend: Math.round(t * 100) / 100 });
  }
  return out;
}

/** §7: no statements about the trend before the 5th weigh-in: "Collecting, 3 of 5". */
export const collecting = (n: number) => (n < TREND_MIN_WEIGH_INS ? `Collecting, ${n} of ${TREND_MIN_WEIGH_INS}` : undefined);

/** §7: a jump of more than 1 kg from the last weigh-in: explain once that it's mostly water and food. */
export const waterJump = (prev: number | undefined, kg: number) => prev !== undefined && Math.abs(kg - prev) > WATER_JUMP_KG;

/** §10.4: far off the last one → "Really?" once. */
export const reallyWeight = (prev: number | undefined, kg: number) => (prev !== undefined ? Math.abs(kg - prev) > REALLY_WEIGHT_JUMP_KG : kg < 30 || kg > 250);

/** Change of the trend over the last n days, if there's a point that far back. */
export function trendChange(points: TrendPoint[], days: number): number | undefined {
  const last = points[points.length - 1];
  if (!last) return undefined;
  const from = [...points].reverse().find((p) => daysBetween(p.day, last.day) >= days);
  return from ? Math.round((last.trend - from.trend) * 10) / 10 : undefined;
}
