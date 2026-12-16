import { DAY_START_HOUR } from '../engine/tuning';

/**
 * The app's day. A new day starts at 04:00 in the phone's current time zone, so a late
 * dinner at 01:00 still belongs to the evening before. Every entry stores its day as text
 * ("2026-12-16") when it is made, so travelling never moves old entries to another day.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** Year, month, day and hour of a moment in a time zone (the phone's when none is given). */
function localParts(at: number, timeZone?: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') };
}

/** "2026-12-31" + 1 → "2027-01-01". Calendar arithmetic only, no time zones involved. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** The app day a moment belongs to: 04:00 to 03:59 the next morning is one day. */
export function dayKey(at: number = Date.now(), timeZone?: string): string {
  const p = localParts(at, timeZone);
  const day = `${p.y}-${pad(p.m)}-${pad(p.d)}`;
  return p.h < DAY_START_HOUR ? addDays(day, -1) : day;
}

/** Between midnight and 04:00 the calendar already says tomorrow; the app still says today. */
export const afterMidnight = (at: number = Date.now(), timeZone?: string) => localParts(at, timeZone).h < DAY_START_HOUR;

/** Monday of the week a day belongs to (weeks start on Monday). */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
}

/** Whole days from a to b ("2026-12-01" → "2026-12-16" is 15). */
export function daysBetween(a: string, b: string): number {
  const t = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86_400_000);
}
