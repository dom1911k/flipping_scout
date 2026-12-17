import { REMINDER } from './tuning';

/**
 * §6.1, §10.4 when a meal reminder rings. The phone's alarm (Android, MealReminders.kt) runs
 * the same rules; these are here so the app can say what will happen, and so they're tested.
 */

const mins = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const hhmm = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

/** "13:00" → "13:45". */
export const reminderTime = (mealTime: string, afterMin = REMINDER.afterMin) => hhmm(mins(mealTime) + afterMin);

/** Inside 21:30–08:00 (over midnight) nothing rings. */
export function inQuiet(t: string, from = REMINDER.quietFrom, to = REMINDER.quietTo): boolean {
  const x = mins(t);
  const f = mins(from);
  const e = mins(to);
  return f <= e ? x >= f && x < e : x >= f || x < e;
}

/** Whether a reminder rings: not logged, outside the quiet hours, and under 3 today. */
export function shouldRemind(o: { at: string; logged: boolean; sentToday: number }): boolean {
  return !o.logged && !inQuiet(o.at) && o.sentToday < REMINDER.maxPerDay;
}
