import { programme, template } from '../engine/programme';
import { DEFAULT_ANCHORS, E1RM_DIVISOR } from '../engine/tuning';
import { presetGym } from '../engine/gym';
import { dayKey } from './day';
import { db, newId, setMeta } from './db';
import { addEntry, saveMeal, saveUsual, saveWeighIn } from './food';
import { current, finishSession, logSet, planSession, setsOf, startSession, type SessionRow } from './session';
import { defaultSettings, saveGym, saveProfile, saveSettings } from './training';

/**
 * Made-up data for the screenshot tool only (scripts/screens.mjs), loaded in the browser when
 * demo mode is on. Never part of what the phone runs. The sessions go through the real rules:
 * the screenshot tool moves the clock to each day and calls `session` here.
 */

export async function setup(returnDay: string) {
  await saveProfile({ id: 'me', height: 183, birthYear: 1991, sex: 'male', weight: 86.4, activity: 'some' });
  await saveGym(presetGym(), true);
  await saveSettings({ ...defaultSettings(returnDay), layoff: 'longer', reentryWeeks: 3 });
  await setMeta('setupDone', true);
  await setMeta('anchors', DEFAULT_ANCHORS.map((a) => ({ ...a })));
  await setMeta('notifAsked', true);
  await setMeta('prefsCardDone', true);
  const rec = (exerciseId: string, weight: number, reps: number, when: string, exact = false) => db.pastRecords.put({ id: newId(), exerciseId, weight, reps, when, exact } as never);
  await rec('bench', 100, 5, 'summer 2019');
  await rec('squat', 120, 5, 'spring 2019');
  await rec('deadlift', 150, 3, 'spring 2019', true);
  await rec('ohp', 62.5, 5, 'summer 2019');
  await setMeta('recordsCardDone', true);
  const u = (anchor: string, weekend: boolean, name: string, items: [string, number, number][]) =>
    saveUsual({ id: newId(), anchor, weekend, name, items: items.map(([n, kcal, protein]) => ({ name: n, kcal, protein })) });
  await u('breakfast', false, 'Oats with skyr and berries', [
    ['Oats 80 g', 300, 10],
    ['Skyr 150 g', 95, 16],
    ['Blueberries 100 g', 57, 1],
    ['Honey 1 tsp', 30, 0],
    ['Coffee with milk', 40, 2],
  ]);
  await u('breakfast', true, 'Eggs on toast', [
    ['3 eggs', 230, 19],
    ['2 slices sourdough', 220, 8],
    ['Butter', 70, 0],
  ]);
  const m = (name: string, items: [string, number, number][], uses: Record<string, number>) =>
    saveMeal({ id: newId(), name, items: items.map(([n, kcal, protein]) => ({ name: n, kcal, protein })), uses, lastUsed: Date.now() });
  await m('Rice-cooker salmon rice', [['Salmon 150 g', 310, 31], ['Rice 90 g dry', 320, 6], ['Butter 10 g', 72, 0], ['Soy sauce', 10, 1]], { dinner: 6 });
  await m('Tofu stir-fry with rice', [['Tofu 200 g', 250, 28], ['Rice 90 g dry', 320, 6], ['Vegetables', 80, 4], ['Oil', 90, 0]], { dinner: 4 });
  await m('Korean beef and rice', [['Beef mince 150 g', 330, 30], ['Rice 90 g dry', 320, 6], ['Sauce', 60, 1]], { dinner: 3 });
  await m('Chicken wrap from the shop', [['Wrap', 520, 32]], { lunch: 5 });
  await m('Skyr with banana', [['Skyr 250 g', 160, 27], ['Banana', 100, 1]], { snack: 4 });
}

/** One finished session on the clock's current day, every set as planned, reps at the top of the range. */
export async function session(templateId: string, size: 'full' | 'short' = 'full') {
  const t = template(templateId)!;
  // A believable comeback: the real max starts near what calibration finds (about half the old
  // best) and climbs 1 % of it a session; "how many more" is answered from it, as a person would.
  const k = await db.sessions.where('status').equals('done').count();
  const real = (lift: string) => ({ bench: 117, squat: 140, ohp: 73, deadlift: 165 } as Record<string, number>)[lift] * (0.52 + 0.01 * k);
  const left = (lift: string, w: number | undefined, reps: number, fallback: number) => {
    if (!w || !real(lift)) return fallback;
    return Math.max(0, Math.min(5, Math.round(E1RM_DIVISOR * (real(lift) / w - 1) - reps)));
  };
  const id = await startSession(await planSession(t, size));
  let s = (await db.sessions.get(id)) as unknown as SessionRow;
  for (let n = 0; n < 80; n++) {
    const sets = await setsOf(id);
    const x = current(s, sets);
    if (!x) break;
    const calib = x.set.kind === 'calibration';
    // Finding the weight: plenty left until about 60% of the old best, then 3.
    const easy = calib && (x.set.weight ?? 0) < ({ bench: 40, squat: 50, ohp: 27.5, deadlift: 60 } as Record<string, number>)[x.item.exerciseId];
    const top = x.set.kind === 'warmup' || calib ? x.set.reps : x.item.reps[1];
    const r = await logSet(s, x, { weight: x.set.weight, band: x.set.band, reps: top, reserve: x.set.ask || calib ? (calib ? (easy ? 5 : 3) : left(x.item.exerciseId, x.set.weight, top, x.item.reserve[1])) : undefined });
    s = r.session;
  }
  const done = await finishSession(s);
  // The clock stands still while seeding: give it a believable length, about 2 minutes a set.
  const n = (await setsOf(id)).length;
  await db.sessions.update(id, { endedAt: done.startedAt + Math.round(n * 2.1) * 60000 });
  return id;
}

export async function food(day: string, o: { breakfast?: boolean; lunch?: 'wrap' | 'rough' | 'skipped'; dinner?: boolean; snack?: boolean } = {}) {
  const usual = ((await db.usualMeals.toArray()) as unknown as { anchor: string; weekend: boolean; name: string; items: { name: string; kcal: number; protein: number }[]; id: string }[]).find((u) => u.anchor === 'breakfast' && !u.weekend)!;
  const at = (h: number) => new Date(`${day}T${String(h).padStart(2, '0')}:10`).getTime();
  if (o.breakfast !== false) await addEntry({ day, meal: 'breakfast', at: at(8), kind: 'food', name: usual.name, items: usual.items, kcal: 522, protein: 29, source: 'usual', mealId: usual.id });
  if (o.lunch === 'wrap') await addEntry({ day, meal: 'lunch', at: at(13), kind: 'food', name: 'Chicken wrap from the shop', kcal: 520, protein: 32, source: 'saved' });
  if (o.lunch === 'rough') await addEntry({ day, meal: 'lunch', at: at(13), kind: 'food', name: 'Normal plate, medium protein', kcal: 650, protein: 30, estimate: true, source: 'rough' });
  if (o.lunch === 'skipped') await addEntry({ day, meal: 'lunch', at: at(13), kind: 'skipped' });
  if (o.snack) await addEntry({ day, meal: 'snack', at: at(16), kind: 'food', name: 'Skyr with banana', kcal: 260, protein: 28, source: 'saved' });
  if (o.dinner) await addEntry({ day, meal: 'dinner', at: at(19), kind: 'food', name: 'Rice-cooker salmon rice', kcal: 712, protein: 38, source: 'saved' });
}

export const weigh = (day: string, kg: number) => saveWeighIn(day, kg);
export const today = () => dayKey();
export const queue = (id = 'upper-lower') => programme(id).sessions.map((s) => s.id);
export async function openSession(templateId: string) {
  return startSession(await planSession(template(templateId)!, 'full'));
}
