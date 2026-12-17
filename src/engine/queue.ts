import { addDays, daysBetween, weekStart } from '../lib/day';
import { DEFAULT_SET_PACE_S, LIGHTER_WEEK_AFTER_WEEKS, READINESS_LOW_COUNT, SESSIONS_PER_WEEK } from './tuning';
import type { Programme, SessionTemplate } from './types';

/**
 * §5.1: a queue, not a calendar. The next session is always the next one in line; nothing is
 * ever missed or overdue. My preferred days only colour the words.
 */

export interface DoneSession {
  day: string;
  /** The template it came from; free sessions have none and don't move the queue. */
  templateId?: string;
  /** Muscles worked, for "same muscles as yesterday". */
  muscles?: string[];
}

/** The next session in the queue: the one after the last template done, or the first. */
export function nextInQueue(p: Programme, done: DoneSession[]): SessionTemplate {
  const last = [...done].filter((d) => d.templateId && p.sessions.some((s) => s.id === d.templateId)).sort((a, b) => (a.day < b.day ? -1 : 1)).pop();
  if (!last) return p.sessions[0];
  const i = p.sessions.findIndex((s) => s.id === last.templateId);
  return p.sessions[(i + 1) % p.sessions.length];
}

/** The queue from the next one on, e.g. Lower A, Upper B, Lower B, Upper A. */
export function queueFrom(p: Programme, next: SessionTemplate): SessionTemplate[] {
  const i = p.sessions.findIndex((s) => s.id === next.id);
  return p.sessions.map((_, k) => p.sessions[(i + k) % p.sessions.length]);
}

/**
 * §5.1: the week's dots: 4 that fill up, more if I do more. Monday to Sunday, so they start
 * empty every Monday without comment.
 */
export function weekDots(done: DoneSession[], today: string): { filled: number; total: number } {
  const monday = weekStart(today);
  const filled = done.filter((d) => d.day >= monday && d.day <= today).length;
  return { filled, total: Math.max(SESSIONS_PER_WEEK, filled) };
}

/** 0 = Monday … 6 = Sunday. */
export const weekday = (day: string) => (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "this evening", "this morning" … from a time like "18:30". */
export function partOfDay(time: string): string {
  const h = Number(time.split(':')[0]);
  return h < 12 ? 'this morning' : h < 17 ? 'this afternoon' : 'this evening';
}

/**
 * §5.1 Today's line from my preferred days: "Planned for this evening", or "Rest day. Next:
 * Lower A, probably tomorrow". Without preferred days: just the next session.
 */
export function planLine(o: { today: string; days: number[]; time?: string; next: string; trainedToday: boolean }): { training: boolean; text: string } {
  const { today, days, next } = o;
  if (!days.length) return { training: !o.trainedToday, text: o.trainedToday ? `Next: ${next}` : `Next: ${next}, whenever suits you` };
  if (!o.trainedToday && days.includes(weekday(today))) return { training: true, text: `${next}, planned for ${o.time ? partOfDay(o.time) : 'today'}` };
  for (let k = 1; k <= 7; k++) {
    const d = addDays(today, k);
    if (days.includes(weekday(d))) {
      const when = k === 1 ? 'tomorrow' : `on ${WEEKDAYS[weekday(d)]}`;
      return { training: false, text: `${o.trainedToday ? 'Done for today' : 'Rest day'}. Next: ${next}, probably ${when}` };
    }
  }
  return { training: false, text: `Next: ${next}` };
}

/** §5.1: trained the same muscles yesterday → suggest a rest day or a Short session. */
export function sameMusclesAsYesterday(done: DoneSession[], today: string, next: string[]): string[] {
  const y = addDays(today, -1);
  const yesterday = new Set(done.filter((d) => d.day === y).flatMap((d) => d.muscles ?? []));
  return [...new Set(next.filter((m) => yesterday.has(m)))];
}

// ---- Readiness (§5.6) ----

export type Level = 'low' | 'ok' | 'good';
export interface Readiness {
  sleep: Level;
  energy: Level;
  soreness: Level;
}
export const READY: Readiness = { sleep: 'ok', energy: 'ok', soreness: 'ok' };
/** Two of three low → offer the Short version or one set fewer. */
export const lowDay = (r: Readiness) => [r.sleep, r.energy, r.soreness].filter((x) => x === 'low').length >= READINESS_LOW_COUNT;

// ---- Lighter week (§5.4) ----

/**
 * Offered after 6 weeks of steady training (3 or more sessions in each), or earlier if two main
 * lifts dropped twice and I've been feeling run down. Counted since the last lighter week or
 * the start of training.
 */
export function lighterWeekDue(o: {
  today: string;
  sessions: DoneSession[];
  since: string;
  mainLiftsDroppingTwice: number;
  runDownSessions: number;
}): boolean {
  if (o.mainLiftsDroppingTwice >= 2 && o.runDownSessions >= 2) return true;
  let monday = weekStart(o.today);
  let steady = 0;
  for (let w = 0; w < 52; w++) {
    monday = addDays(monday, -7);
    if (monday < weekStart(o.since)) break;
    const n = o.sessions.filter((s) => s.day >= monday && s.day < addDays(monday, 7)).length;
    if (n >= 3) steady++;
    else break;
  }
  return steady >= LIGHTER_WEEK_AFTER_WEEKS;
}

// ---- Time left (§5.7) ----

/**
 * Seconds per set, learned from my real pace: the median gap between logged sets in recent
 * sessions, by main lifts and accessories. Before there's enough, the defaults.
 */
export function learnedPace(gaps: { main: number[]; accessory: number[] }): { main: number; accessory: number } {
  const median = (xs: number[], fallback: number) => {
    const ok = xs.filter((x) => x > 20 && x < 900).sort((a, b) => a - b);
    return ok.length >= 6 ? ok[Math.floor(ok.length / 2)] : fallback;
  };
  return { main: median(gaps.main, DEFAULT_SET_PACE_S.main), accessory: median(gaps.accessory, DEFAULT_SET_PACE_S.accessory) };
}

/** Roughly how many minutes are left: remaining sets × pace, warm-ups at half. */
export function minutesLeft(remaining: { main: number; warmups: number; accessory: number }, pace: { main: number; accessory: number }): number {
  const s = remaining.main * pace.main + remaining.warmups * pace.main * 0.4 + remaining.accessory * pace.accessory;
  return Math.max(0, Math.round(s / 60));
}

/** Days since the last session of any kind; undefined if there was none. */
export const daysSinceLast = (done: DoneSession[], today: string) => {
  const last = [...done].map((d) => d.day).sort().pop();
  return last ? daysBetween(last, today) : undefined;
};
