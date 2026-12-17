// Screenshots at Pixel 9 size (412 × 915), light and dark, with made-up data: every screen of the
// app plus each mock-up. Written to .cache/screens/ (never committed). Run: npm run screens
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}.cache/screens`;
mkdirSync(out, { recursive: true });

const server = await createServer({ root, logLevel: 'error', server: { port: 5199, strictPort: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const scale = Number(process.env.SCALE ?? 2);

/** Pixel 9 in Germany: the clock and the time zone are set per screenshot, so Today shows a fixed time of day. */
const CTX = { viewport: { width: 412, height: 915 }, deviceScaleFactor: scale, timezoneId: 'Europe/Berlin', locale: 'en-GB' };
const at = (day, time) => new Date(`${day}T${time}:00+01:00`);
const order = [];

async function shots(page, name, scheme, max = 4) {
  await page.waitForTimeout(450);
  // Long screens: one shot per screenful, as you'd see them while scrolling.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const n = Math.min(max, 1 + Math.max(0, Math.ceil((height - 915) / 760)));
  for (let i = 0; i < n; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), i * 760);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${out}/app-${name}${n > 1 ? `-${i + 1}` : ''}-${scheme}.png` });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  if (!order.includes(name)) order.push(name);
}
const tap = async (page, name, role = 'button') => {
  await page.getByRole(role, { name, exact: false }).first().click();
  await page.waitForTimeout(300);
};

// Made-up history: back after a long break on Wed 2 December, Re-entry of 3 weeks, today is Thu 17 December.
const DAYS = [
  ['2026-12-02', 'upper-a'], ['2026-12-03', 'lower-a'], ['2026-12-05', 'upper-b'], ['2026-12-07', 'lower-b'],
  ['2026-12-08', 'upper-a'], ['2026-12-10', 'lower-a'], ['2026-12-11', 'upper-b'], ['2026-12-14', 'lower-b'],
  ['2026-12-15', 'upper-a'], ['2026-12-16', 'lower-a'],
];
const WEIGHTS = [['2026-12-02', 86.4], ['2026-12-03', 86.9], ['2026-12-04', 86.1], ['2026-12-05', 86.3], ['2026-12-07', 85.8], ['2026-12-08', 86.2], ['2026-12-09', 85.9], ['2026-12-10', 85.6], ['2026-12-11', 86.0], ['2026-12-12', 85.4], ['2026-12-14', 85.7], ['2026-12-15', 85.3], ['2026-12-16', 85.5]];

async function seed(page) {
  await page.clock.setFixedTime(at('2026-12-02', '07:30'));
  await page.goto(url);
  await page.waitForFunction(() => window.rackDemo);
  await page.evaluate(() => window.rackDemo.setup('2026-12-02'));
  for (const [d, kg] of WEIGHTS) await page.evaluate(([d, kg]) => window.rackDemo.weigh(d, kg), [d, kg]);
  for (let i = 2; i <= 16; i++) {
    const d = `2026-12-${String(i).padStart(2, '0')}`;
    const opts = { lunch: ['wrap', 'rough', 'wrap', 'skipped'][i % 4], snack: i % 3 === 0, dinner: d !== '2026-12-16' };
    await page.evaluate(([d, o]) => window.rackDemo.food(d, o), [d, opts]);
  }
  for (const [d, t] of DAYS) {
    await page.clock.setFixedTime(at(d, '18:40'));
    await page.evaluate((t) => window.rackDemo.session(t), t);
  }
  // Stage 2: food database, scanned packs, a pot, Cut, and each day's targets.
  await page.evaluate(() => window.rackDemo.eatSetup('2026-12-02', '2026-12-16'));
}

/** Closes every open sheet. */
const closeSheets = async (page) => {
  for (let i = 0; i < 4 && (await page.getByRole('button', { name: 'Close' }).count()); i++) {
    await page.getByRole('button', { name: 'Close' }).last().click();
    await page.waitForTimeout(250);
  }
};

try {
  for (const scheme of ['light', 'dark']) {
    // Quick start, on a fresh phone.
    {
      const ctx = await browser.newContext({ ...CTX, colorScheme: scheme });
      await ctx.addInitScript(() => localStorage.setItem('rack.demo', '1'));
      const page = await ctx.newPage();
      await page.clock.setFixedTime(at('2026-12-02', '07:30'));
      await page.goto(url);
      await page.waitForSelector('h1');
      await shots(page, 'quick-start-welcome', scheme);
      await tap(page, 'Start fresh');
      await shots(page, 'quick-start-you', scheme, 1);
      await tap(page, 'Next');
      await shots(page, 'quick-start-gym', scheme);
      await tap(page, 'Next');
      await shots(page, 'quick-start-training', scheme, 2);
      await tap(page, 'Next');
      await tap(page, 'Yes');
      await page.getByRole('button', { name: 'Shoulder' }).click();
      await shots(page, 'quick-start-pain', scheme, 2);
      await ctx.close();
    }

    // Three days well under: the too-little card. And Food data before the database is imported.
    {
      const ctx = await browser.newContext({ ...CTX, colorScheme: scheme });
      await ctx.addInitScript(() => localStorage.setItem('rack.demo', '1'));
      const page = await ctx.newPage();
      await page.clock.setFixedTime(at('2026-12-13', '07:30'));
      await page.goto(url);
      await page.waitForFunction(() => window.rackDemo);
      await page.evaluate(() => window.rackDemo.setup('2026-12-02'));
      for (const [d, kg] of WEIGHTS) await page.evaluate(([d, kg]) => window.rackDemo.weigh(d, kg), [d, kg]);
      for (const d of ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']) await page.evaluate((d) => window.rackDemo.food(d, { lunch: 'skipped', dinner: true }), d);
      await page.evaluate(() => window.rackDemo.eatSetup('2026-12-13', '2026-12-16', { catalog: false }));
      await page.clock.setFixedTime(at('2026-12-17', '12:10'));
      await page.goto(url);
      await page.waitForSelector('main h1');
      await shots(page, 'today-too-little', scheme, 1);
      await tap(page, 'Settings');
      await tap(page, 'Food data');
      await shots(page, 'food-data-empty', scheme, 2);
      await ctx.close();
    }

    const ctx = await browser.newContext({ ...CTX, colorScheme: scheme });
    await ctx.addInitScript(() => localStorage.setItem('rack.demo', '1'));
    const page = await ctx.newPage();
    await seed(page);

    // Thursday morning: yesterday's dinner is missing, weigh-in, usual breakfast.
    await page.clock.setFixedTime(at('2026-12-17', '07:40'));
    await page.goto(url);
    await page.waitForSelector('main h1');
    await shots(page, 'today-morning', scheme, 2);
    await page.getByRole('button', { name: 'More weight' }).click();
    await page.getByRole('button', { name: 'Less weight' }).click();
    await page.getByRole('button', { name: 'Less weight' }).click();
    await page.getByRole('button', { name: /^Save .* kg$/ }).click();
    await page.waitForTimeout(300);
    await tap(page, 'Ate it');
    await tap(page, 'Skipped');
    await page.waitForTimeout(4500);

    // Lunchtime: lunch with its target and a scan button; tonight's dinner planned at noon.
    await page.clock.setFixedTime(at('2026-12-17', '12:40'));
    await page.evaluate(() => window.rackDemo.plan('2026-12-17', 'dinner', 'Korean beef and rice'));
    await page.goto(url);
    await page.waitForSelector('main h1');
    await shots(page, 'today-midday', scheme, 1);
    await tap(page, 'Eat');
    await shots(page, 'eat-midday', scheme, 2);
    // Search: rice raw and cooked, side by side.
    await page.getByRole('button', { name: /^Add to/ }).click();
    await tap(page, 'Search');
    await page.getByPlaceholder('Reis, Skyr').fill('Reis');
    await shots(page, 'eat-search', scheme, 1);
    await page.getByRole('button', { name: /Reis poliert, roh/ }).first().click();
    await page.waitForTimeout(300);
    await page.locator('[role=dialog] input').last().fill('90');
    await shots(page, 'eat-amount', scheme, 1);
    await closeSheets(page);
    // A pack scanned before: last time's amount first.
    await page.getByRole('button', { name: 'Scan a pack' }).click();
    await shots(page, 'eat-scan', scheme, 1);
    await closeSheets(page);
    // A barcode Open Food Facts doesn't know: read the label next.
    await page.route(/openfoodfacts\.org/, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ status: 'failure', result: { id: 'product_not_found' } }) }));
    await page.evaluate(() => (window.rackDemoScan = '4006381333931'));
    await page.getByRole('button', { name: 'Scan a pack' }).click();
    await shots(page, 'eat-label', scheme, 1);
    await closeSheets(page);
    await page.evaluate(() => delete window.rackDemoScan);
    // A pot for three: the usual share first.
    await page.getByRole('button', { name: /^Add to/ }).click();
    await page.getByRole('button', { name: /^Tofu stir-fry/ }).first().click();
    await shots(page, 'eat-pot', scheme, 1);
    await closeSheets(page);

    // Late afternoon, before training: the session first, a snack hint, then the next meal.
    await page.clock.setFixedTime(at('2026-12-17', '13:05'));
    await page.evaluate(() => window.rackDemo.food('2026-12-17', { breakfast: false, lunch: 'wrap' }));
    await page.clock.setFixedTime(at('2026-12-17', '17:35'));
    await page.goto(url);
    await page.waitForSelector('main h1');
    await shots(page, 'today-before-training', scheme, 2);
    await tap(page, 'Train');
    await shots(page, 'train', scheme, 3);
    await tap(page, 'Start Upper B');
    await shots(page, 'start', scheme, 2);
    await tap(page, 'Start Upper B');
    await shots(page, 'workout-warm-up', scheme, 1);
    // Warm-ups, then the first work set.
    for (let i = 0; i < 8 && (await page.locator('[data-kind=warmup]').count()); i++) {
      await page.getByRole('button', { name: /^Done/ }).click();
      await page.waitForTimeout(250);
    }
    await page.clock.setFixedTime(at('2026-12-17', '17:48'));
    await shots(page, 'workout-set', scheme, 1);
    // Through the sets until the rest that asks "How many more could you have done?".
    for (let i = 0; i < 12; i++) {
      if (await page.getByRole('button', { name: 'Skip rest' }).count()) {
        if (await page.getByRole('radiogroup', { name: 'How many more could you have done?' }).count()) break;
        await tap(page, 'Skip rest');
      } else await page.getByRole('button', { name: /^Done/ }).click();
      await page.waitForTimeout(250);
    }
    await shots(page, 'workout-rest', scheme, 1);
    await tap(page, '4', 'radio');
    // Jump the clock between sets, never during a rest: an overdue rest ends by itself.
    if (await page.getByRole('button', { name: 'Skip rest' }).count()) await tap(page, 'Skip rest');
    await page.clock.setFixedTime(at('2026-12-17', '18:14'));
    // On to the superset.
    for (let i = 0; i < 30; i++) {
      const body = await page.locator('main').innerText();
      if (/superset/i.test(body)) break;
      if (await page.getByRole('button', { name: 'Skip rest' }).count()) await tap(page, 'Skip rest');
      else await page.getByRole('button', { name: /^Done/ }).click();
      await page.waitForTimeout(200);
    }
    await shots(page, 'workout-superset', scheme, 1);
    await tap(page, 'Pain');
    await shots(page, 'workout-pain', scheme, 1);
    await page.getByRole('button', { name: 'Close' }).click();
    await tap(page, 'Finish here');
    await shots(page, 'end', scheme, 2);
    await tap(page, 'Close');

    // Evening: dinner and the day so far.
    await page.clock.setFixedTime(at('2026-12-17', '19:50'));
    await page.goto(url);
    await page.waitForSelector('main h1');
    await shots(page, 'today-evening', scheme, 1);
    await tap(page, 'Eat');
    await shots(page, 'eat', scheme, 2);
    await page.getByRole('button', { name: /^Add to/ }).click();
    await shots(page, 'eat-add-my-meals', scheme, 1);
    await tap(page, 'Rough guess', 'radio');
    await shots(page, 'eat-add-rough-guess', scheme, 1);
    await page.getByRole('button', { name: /~650/ }).nth(1).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Normal plate, medium protein' }).first().click();
    await shots(page, 'eat-entry', scheme, 1);
    await page.getByRole('button', { name: 'Close' }).click();

    // Late, everything logged.
    await page.clock.setFixedTime(at('2026-12-17', '21:40'));
    await page.goto(url);
    await page.waitForSelector('main h1');
    await shots(page, 'today-late', scheme, 1);

    for (const [name, steps, max] of [
      ['progress', [/^Progress$/], 3],
      ['weight', [/^Progress$/, /^All weigh-ins/], 2],
      ['history', [/^Train$/, /^History/], 2],
      ['session', [/^Train$/, /^History/, /Lower A/], 2],
      ['exercises', [/^Train$/, /^Exercises/], 1],
      ['exercise', [/^Train$/, /^Exercises/, /^Bench press$/], 2],
      ['records', [/^Train$/, /^Earlier records/], 1],
      ['record-sheet', [/^Train$/, /^Earlier records/, /^120 × 5/], 1],
      ['log-past', [/^Train$/, /^History/, /^Log a past session/], 1],
      ['training-settings', [/^Train$/, /^Programme and days/], 2],
      ['settings', [/^Settings$/], 2],
      ['gym', [/^Settings$/, /^Gyms and equipment/, /^Home/], 3],
      ['meal-times', [/^Settings$/, /^Meal times/], 2],
      ['my-meals', [/^Settings$/, /^My meals/], 2],
      ['meal', [/^Settings$/, /^My meals/, /^Oats with skyr/], 1],
      ['food-week', [/^Eat$/, /^This week/], 2],
      ['targets', [/^Settings$/, /^Targets/], 3],
      ['reminders', [/^Settings$/, /^Reminders/], 2],
      ['food-data', [/^Settings$/, /^Food data/], 2],
      ['meal-pot', [/^Settings$/, /^My meals/, /^Tofu stir-fry/], 2],
      ['meal-template', [/^Settings$/, /^My meals/, /^Kimchi tuna rice/], 2],
    ]) {
      await page.goto(url);
      await page.waitForSelector('main h1');
      for (const label of steps) await tap(page, label);
      await shots(page, name, scheme, max);
    }

    // Filling in a template: type the grams, the numbers follow.
    await page.getByRole('button', { name: /^Rice/ }).first().click();
    await page.locator('[role=dialog] input').first().fill('180');
    await shots(page, 'meal-item', scheme, 1);
    await closeSheets(page);

    // Saturday lunchtime: a rest day.
    await page.clock.setFixedTime(at('2026-12-19', '12:40'));
    await page.goto(url);
    await page.waitForSelector('main h1');
    await shots(page, 'today-rest-day', scheme, 1);
    await ctx.close();
  }

  // The mock-ups: each phone on its own.
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 1100 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  await page.goto(`file://${root}docs/mockups.html`);
  await page.evaluate(() => document.fonts.ready);
  const phones = page.locator('.phone');
  const names = ['today-morning', 'today-evening', 'today-rest-day', 'workout-set', 'workout-rest', 'workout-superset', 'eat', 'quick-start-welcome', 'quick-start-gym'];
  for (let i = 0; i < (await phones.count()); i++) {
    await phones.nth(i).screenshot({ path: `${out}/mockup-${names[i >> 1]}-${i % 2 ? 'dark' : 'light'}.png` });
  }
  await page.screenshot({ path: `${out}/mockups-page-top.png` });

  // One overview sheet of the app per colour scheme, easier to look at than single files.
  const { readdirSync } = await import('node:fs');
  for (const scheme of ['light', 'dark']) {
    const files = readdirSync(out).filter((f) => f.startsWith('app-') && f.endsWith(`-${scheme}.png`) && order.includes(f.slice(4).replace(/(-\d)?-(light|dark)\.png$/, '')));
    files.sort((a, b) => order.indexOf(a.slice(4).replace(/(-\d)?-(light|dark)\.png$/, '')) - order.indexOf(b.slice(4).replace(/(-\d)?-(light|dark)\.png$/, '')) || a.localeCompare(b));
    await page.setViewportSize({ width: 6 * 412 + 7 * 24, height: 915 + 2 * 24 });
    await page.setContent(`<body style="margin:0;padding:24px;background:${scheme === 'dark' ? '#0d0c0b' : '#d9d2c5'};display:flex;flex-wrap:wrap;gap:24px">${files
      .map((f) => `<img src="data:image/png;base64,${readFileSync(`${out}/${f}`).toString('base64')}" style="width:412px;height:915px;border-radius:12px">`)
      .join('')}</body>`);
    await page.screenshot({ path: `${out}/overview-app-${scheme}.png`, fullPage: true });
  }
  await ctx.close();
} finally {
  await browser.close();
  await server.close();
}
console.log(`Screenshots in ${out}`);
