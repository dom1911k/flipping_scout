import { programme, template } from '../engine/programme';
import { DEFAULT_ANCHORS, E1RM_DIVISOR } from '../engine/tuning';
import { presetGym } from '../engine/gym';
import { dayKey } from './day';
import { db, newId, setMeta } from './db';
import { addEntry, logSaved, saveFood, saveMeal, saveUsual, saveWeighIn } from './food';
import type { BlsRow } from '../engine/bls';
import { itemFor, type Food } from '../engine/foods';
import type { SavedMeal } from '../engine/food';
import { dayTargets } from '../engine/targets';
import { addDays } from './day';
import { bodyNow } from './targets';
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
  if (o.lunch === 'wrap') await addEntry({ day, meal: 'lunch', at: at(13), kind: 'food', name: 'Chicken wrap from the shop', kcal: 620, protein: 34, source: 'saved' });
  if (o.lunch === 'rough') await addEntry({ day, meal: 'lunch', at: at(13), kind: 'food', name: 'Normal plate, medium protein', kcal: 650, protein: 30, estimate: true, source: 'rough' });
  if (o.lunch === 'skipped') await addEntry({ day, meal: 'lunch', at: at(13), kind: 'skipped' });
  if (o.snack) await addEntry({ day, meal: 'snack', at: at(16), kind: 'food', name: 'Skyr with banana', kcal: 260, protein: 28, source: 'saved' });
  if (o.dinner) await addEntry({ day, meal: 'dinner', at: at(19), kind: 'food', name: 'Rice-cooker salmon rice', kcal: 890, protein: 44, source: 'saved' });
}

export const weigh = (day: string, kg: number) => saveWeighIn(day, kg);
export const today = () => dayKey();
export const queue = (id = 'upper-lower') => programme(id).sessions.map((s) => s.id);
export async function openSession(templateId: string) {
  return startSession(await planSession(template(templateId)!, 'full'));
}

// ---- Stage 2: food database, scanned packs, targets ----

/**
 * A few dozen foods with the real BLS 4.0 codes and names, but values typed from memory, roughly
 * right: for screenshots only. On the phone the database comes from the imported BLS file.
 * Order: kcal, protein, carbs, fat, fibre, sugar, saturated fat, salt per 100 g.
 */
const CATALOG: BlsRow[] = [
  ['C352000', 'Reis poliert, roh', 'White rice raw', 349, 6.8, 78, 0.6, 1.4, 0.2, 0.2, 0],
  ['C352032', 'Reis poliert, gekocht', 'White rice boiled', 116, 2.3, 25.9, 0.2, 0.5, 0.1, 0.1, 0],
  ['C351000', 'Reis unpoliert, roh', 'Brown rice raw', 350, 7.5, 74, 2.2, 3.5, 0.5, 0.5, 0],
  ['C351032', 'Reis unpoliert, gekocht', 'Brown rice boiled', 120, 2.6, 25.5, 0.8, 1.2, 0.2, 0.2, 0],
  ['E401000', 'Teigwaren eifrei, roh', 'Pasta egg-free, raw', 351, 12, 70, 1.5, 3.5, 3, 0.3, 0],
  ['E401032', 'Teigwaren eifrei, gekocht', 'Pasta egg-free, boiled', 138, 4.7, 27.5, 0.6, 1.5, 0.8, 0.1, 0],
  ['C133000', 'Hafer Flocken', 'Oat flakes', 370, 13.5, 59, 7, 10, 1, 1.3, 0],
  ['E111100', 'Hühnerei roh', 'Chicken egg raw', 137, 12.9, 0.7, 9.3, 0, 0.7, 2.7, 0.4],
  ['E111132', 'Hühnerei gekocht', 'Chicken egg boiled', 145, 12.6, 0.8, 10, 0, 0.8, 2.9, 0.4],
  ['V416100', 'Hähnchen Brustfilet, roh', 'Chicken breast fillet, raw', 106, 23.6, 0, 1.2, 0, 0, 0.3, 0.2],
  ['V416132', 'Hähnchen Brustfilet, gekocht', 'Chicken breast fillet, boiled', 150, 31, 0, 2.6, 0, 0, 0.7, 0.2],
  ['T410100', 'Lachs roh', 'Salmon raw', 202, 20, 0, 13.6, 0, 0, 2.5, 0.1],
  ['H861000', 'Tofu', 'Tofu', 125, 13, 1.5, 7.5, 1.5, 0.6, 1.1, 0],
  ['M710100', 'Skyr, Frischkäse < 10 % Fett i. Tr.', 'Skyr Icelandic style strained yogurt < 10 % fat in dry matter', 63, 11, 4, 0.2, 0, 4, 0.1, 0.1],
  ['M713100', 'Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.', 'Quark < 10 % fat in dry matter', 67, 12, 4, 0.3, 0, 4, 0.2, 0.1],
  ['M111300', 'Vollmilch frisch, 3,5 % Fett, pasteurisiert', 'Whole milk, fresh, 3.5 % fat, pasteurised', 64, 3.3, 4.7, 3.5, 0, 4.7, 2.2, 0.1],
  ['G312100', 'Broccoli roh', 'Broccoli raw', 35, 3.8, 2.7, 0.4, 3, 1.7, 0.1, 0],
  ['G312132', 'Broccoli gekocht', 'Broccoli boiled', 30, 3.3, 2.3, 0.3, 3, 1.5, 0.1, 0],
  ['K110100', 'Kartoffel geschält, roh', 'Potatoe peeled, raw', 72, 2, 15, 0.1, 1.6, 0.8, 0, 0],
  ['K110132', 'Kartoffel geschält, gekocht', 'Potatoe peeled, boiled', 70, 1.9, 14.8, 0.1, 1.7, 0.8, 0, 0],
  ['Q630000', 'Süßrahmbutter', 'Sweet cream butter', 741, 0.7, 0.6, 82, 0, 0.6, 52, 0],
  ['Q120000', 'Olivenöl', 'Olive oil', 897, 0, 0, 99.6, 0, 0, 14, 0],
  ['Q180000', 'Rapsöl/Rüböl', 'Rapeseed oil/canola oil', 897, 0, 0, 99.6, 0, 0, 7, 0],
  ['Q230000', 'Sesamöl', 'Sesame oil', 897, 0, 0, 99.6, 0, 0, 14, 0],
  ['R143000', 'Sojasauce/Sojasoße', 'Soya sauce', 70, 9, 6, 0.1, 0.5, 1, 0, 14],
  ['G543100', 'Gemüsepaprika rot, roh', 'Sweet pepper red, raw', 37, 1, 6.4, 0.4, 3.6, 6, 0.1, 0],
  ['U010100', 'Rind Hackfleisch, roh', 'Beef mince, raw', 204, 19, 0, 14, 0, 0, 6, 0.2],
  ['G480100', 'Speisezwiebel roh', 'Onion raw', 30, 1.2, 4.9, 0.2, 1.8, 4.5, 0, 0],
  ['G561100', 'Tomate roh', 'Tomato raw', 19, 1, 2.6, 0.2, 1.3, 2.5, 0, 0],
  ['T121902', 'Thunfisch im eigenen Saft, Konserve, abgetropft', 'Tuna canned, drained', 110, 26, 0, 0.8, 0, 0, 0.2, 0.9],
  ['C119100', 'Bulgur (Hartweizen) roh', 'Bulgur (durum wheat) raw', 350, 12, 69, 1.5, 9, 0.4, 0.3, 0],
  ['G520100', 'Gurke roh', 'Cucumber raw', 13, 0.6, 1.8, 0.2, 0.9, 1.7, 0, 0],
  ['G250100', 'Petersilienblatt roh', 'Parsley leaf raw', 50, 4.4, 7.4, 0.4, 4.3, 0.9, 0.1, 0.1],
  ['F601600', 'Zitronensaft', 'Lemon juice', 25, 0.4, 2.4, 0.2, 0.3, 2.4, 0, 0],
  ['G490100', 'Knoblauch roh', 'Garlic raw', 140, 6, 28, 0.1, 1.8, 1, 0, 0],
  ['G482100', 'Frühlingszwiebel/Lauchzwiebel, roh', 'Spring onion raw', 30, 1.9, 4, 0.3, 2.5, 3.5, 0, 0],
  ['S120000', 'Honig', 'Honey', 309, 0.4, 76, 0, 0, 75, 0, 0],
  ['N410100', 'Kaffee (Getränk)', 'Coffee (infusion)', 2, 0.2, 0.3, 0, 0, 0, 0, 0],
];

const bls = (code: string) => {
  const r = CATALOG.find((x) => x[0] === code)!;
  return { id: `bls:${code}`, name: r[1], per100: { kcal: r[3]!, protein: r[4]!, carbs: r[5]!, fat: r[6]! } };
};

/** Food database, a few scanned packs, my own kimchi, a pot I share, Cut, and each day's targets. */
export async function eatSetup(from: string, to: string, o: { catalog?: boolean } = {}) {
  if (o.catalog !== false) {
    await db.catalog.put({ id: 'bls', version: '4.0', foods: CATALOG } as never);
    await setMeta('blsInfo', { count: 7140, importedAt: Date.parse('2026-12-02T09:00:00Z'), fileName: 'BLS_4_0_Daten_2025_DE.xlsx' });
  }
  await setMeta('eating', { mode: 'cut' });
  const foods: Food[] = [
    { id: 'off:4000417025005', source: 'off', barcode: '4000417025005', name: 'Chicken teriyaki wrap', per100: { kcal: 248, protein: 13.6, carbs: 28, fat: 8.4 }, packG: 250, lastG: 250, uses: 5, lastUsed: Date.parse(`${to}T12:10:00Z`) },
    { id: 'off:4061458009912', source: 'off', barcode: '4061458009912', name: 'High protein pudding chocolate', per100: { kcal: 78, protein: 10, carbs: 5.4, fat: 1.5 }, packG: 200, lastG: 200, uses: 2, favourite: true },
    { id: 'mine:kimchi', source: 'mine', name: 'Kimchi', per100: { kcal: 25, protein: 1.6, carbs: 3.2, fat: 0.5 }, uses: 3 },
  ];
  for (const f of foods) await saveFood(f);
  // The tofu stir-fry is a pot for three, built from weighed ingredients.
  const meals = (await db.meals.toArray()) as unknown as SavedMeal[];
  const tofu = meals.find((m) => m.name.startsWith('Tofu'));
  if (tofu)
    await saveMeal({
      ...tofu,
      items: [itemFor(bls('H861000'), 400), itemFor(bls('C352000'), 250, 'raw'), itemFor(bls('G312100'), 300, 'raw'), itemFor(bls('G543100'), 150), itemFor(bls('R143000'), 30), itemFor(bls('Q180000'), 20)],
      pot: { servings: 3, usualShare: 0.4 },
    });
  await targetsFor(from, to);
}

/** Each day's copy of its targets, as if the app had been open on each of them. */
export async function targetsFor(from: string, to: string) {
  const { body } = await bodyNow();
  if (!body) return;
  for (let d = from; d <= to; d = addDays(d, 1)) await db.days.put({ day: d, targets: dayTargets(body, 'cut') } as never);
}

/** Tonight's dinner, planned at noon (§6.2). */
export async function plan(day: string, meal: string, name: string) {
  const m = ((await db.meals.toArray()) as unknown as SavedMeal[]).find((x) => x.name === name)!;
  return logSaved(m, meal, day, { planned: true });
}
