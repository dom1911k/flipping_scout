import { App as CapApp } from '@capacitor/app';
import { dayStatus, isWeekend, type Anchor, type Entry, type UsualMeal } from '../engine/food';
import { REMINDER } from '../engine/tuning';
import { addDays, dayKey } from './day';
import { db, getMeta, setMeta } from './db';
import { isNative, Rack } from './native';

/**
 * §6.1 reminders: quiet, only if that meal isn't logged 45 minutes after its time, never
 * repeated. The notification has the answer built in: "Ate my usual", "Skipped", "Open".
 *
 * The phone's own alarm clock (Android) fires them, also when Rack is closed, after a restart
 * and after an update. Rack tells it which meals are logged today, so it stays quiet for those.
 * Answers tapped in a notification are kept by Android first and taken over here when the app
 * opens (§11), so nothing gets lost.
 */

export interface ReminderSettings {
  /** Meal ids with a reminder. Off unless I switch one on. */
  meals: string[];
}

export const reminderSettings = () => getMeta<ReminderSettings>('reminders', { meals: [] });

/** Sends the current meals and reminders to Android, which schedules them. */
export async function syncReminders(): Promise<void> {
  if (!isNative) return;
  const s = await reminderSettings();
  const anchors = await getMeta<Anchor[] | null>('anchors', null);
  const list = anchors ?? [];
  const usuals = (await db.usualMeals.toArray()) as unknown as UsualMeal[];
  const meals = list
    .filter((a) => s.meals.includes(a.id))
    .map((a) => {
      const mine = usuals.filter((u) => u.anchor === a.id);
      const weekday = mine.find((u) => !u.weekend);
      const weekend = mine.find((u) => u.weekend) ?? weekday;
      return { id: a.id, name: a.name, time: a.time, main: a.main, usualWeekday: weekday?.name ?? '', usualWeekend: weekend?.name ?? '' };
    });
  await Rack.setReminders({ meals, delayMin: REMINDER.afterMin, quietFrom: REMINDER.quietFrom, quietTo: REMINDER.quietTo, maxPerDay: REMINDER.maxPerDay }).catch(() => undefined);
  await mealsChanged(dayKey());
}

/** Tells Android which of today's meals are already logged or skipped, so their reminders stay quiet. */
export async function mealsChanged(day: string): Promise<void> {
  if (!isNative || day !== dayKey()) return;
  const entries = (await db.foodLog.where('day').equals(day).toArray()) as unknown as Entry[];
  const meals = [...new Set(entries.filter((e) => !e.planned).map((e) => e.meal))];
  await Rack.setLogged({ day, meals }).catch(() => undefined);
}

export interface ReminderAnswer {
  day: string;
  meal: string;
  answer: 'usual' | 'skipped';
  at: number;
}

/** Takes over what was tapped in notifications while Rack was closed. */
export async function takeAnswers(): Promise<number> {
  if (!isNative) return 0;
  const { answers } = await Rack.takeReminderAnswers().catch(() => ({ answers: [] as ReminderAnswer[] }));
  if (!answers.length) return 0;
  const food = await import('./food');
  for (const a of answers) {
    const already = (await food.entriesOn(a.day)).some((e) => e.meal === a.meal && !e.planned);
    if (already) continue;
    if (a.answer === 'skipped') await food.mark(a.day, a.meal, 'skipped');
    else {
      const usuals = await food.usualMeals();
      const mine = usuals.filter((u) => u.anchor === a.meal);
      const u = (isWeekend(a.day) && mine.find((x) => x.weekend)) || mine.find((x) => !x.weekend) || mine[0];
      if (u) await food.logUsual(u, a.day);
    }
  }
  return answers.length;
}

/** Keeps the phone's alarms and Rack's answers in step: at start and whenever Rack comes back. */
export function startReminders(): () => void {
  if (!isNative) return () => undefined;
  void takeAnswers().then(() => syncReminders());
  const subs = [
    CapApp.addListener('resume', () => void takeAnswers().then(() => mealsChanged(dayKey()))),
    Rack.addListener('reminderAnswer', () => void takeAnswers()),
  ];
  return () => subs.forEach((sub) => void sub.then((s) => s.remove()));
}

/**
 * §6.1 "Suggest switching on one or two during the first week (the meals I tend to miss)".
 * Main meals that were missing on at least 2 of the days so far, at most two of them.
 */
export async function reminderSuggestion(anchors: Anchor[], today = dayKey()): Promise<Anchor[]> {
  if ((await getMeta('reminderSuggested', false)) || (await reminderSettings()).meals.length) return [];
  const first = (await db.foodLog.orderBy('day').first()) as unknown as Entry | undefined;
  if (!first) return [];
  const since = first.day;
  const days: string[] = [];
  for (let d = since; d < today; d = addDays(d, 1)) days.push(d);
  if (days.length < REMINDER.suggestAfterDays || days.length > REMINDER.suggestWithinDays) return [];
  const entries = (await db.foodLog.where('day').between(since, today, true, false).toArray()) as unknown as Entry[];
  const missed = new Map<string, number>();
  for (const d of days) for (const m of dayStatus(anchors, entries.filter((e) => e.day === d)).missing) missed.set(m.id, (missed.get(m.id) ?? 0) + 1);
  return anchors.filter((a) => (missed.get(a.id) ?? 0) >= REMINDER.suggestMissedDays).sort((a, b) => (missed.get(b.id) ?? 0) - (missed.get(a.id) ?? 0)).slice(0, 2);
}

export const answerSuggestion = () => setMeta('reminderSuggested', true);

export async function setReminder(meal: string, on: boolean): Promise<boolean> {
  if (on && isNative) {
    const { allowed } = await Rack.askNotifications().catch(() => ({ allowed: false }));
    if (!allowed) return false;
  }
  const s = await reminderSettings();
  const meals = on ? [...new Set([...s.meals, meal])] : s.meals.filter((m) => m !== meal);
  await setMeta('reminders', { ...s, meals });
  await syncReminders();
  return true;
}
