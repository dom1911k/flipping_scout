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

/** Each app screen: how to get there from a fresh start, and how many screens of scrolling to keep. */
const APP = [
  ['today', []],
  ['train', [['button', 'Train']]],
  ['eat', [['button', 'Eat']]],
  ['progress', [['button', 'Progress']]],
  ['settings', [['button', 'Settings']]],
  ['data', [['button', 'Settings'], ['button', 'Data and backup']]],
  ['phone-tests', [['button', 'Settings'], ['button', 'Phone tests']]],
];

try {
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: scale, colorScheme: scheme });
    await ctx.addInitScript(() => localStorage.setItem('rack.demo', '1'));
    const page = await ctx.newPage();
    for (const [name, steps] of APP) {
      await page.goto(url);
      await page.waitForSelector('main h1');
      for (const [role, label] of steps) await page.getByRole(role, { name: label }).first().click();
      await page.waitForTimeout(400);
      // Long screens: one shot per screenful, as you'd see them while scrolling.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const shots = Math.min(4, 1 + Math.max(0, Math.ceil((height - 915) / 760)));
      for (let i = 0; i < shots; i++) {
        await page.evaluate((y) => window.scrollTo(0, y), i * 760);
        await page.waitForTimeout(150);
        await page.screenshot({ path: `${out}/app-${name}${shots > 1 ? `-${i + 1}` : ''}-${scheme}.png` });
      }
    }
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
    const files = readdirSync(out).filter((f) => f.startsWith('app-') && f.endsWith(`-${scheme}.png`));
    const order = APP.map(([n]) => n);
    files.sort((a, b) => order.indexOf(a.slice(4).replace(/(-\d)?-(light|dark)\.png$/, '')) - order.indexOf(b.slice(4).replace(/(-\d)?-(light|dark)\.png$/, '')) || a.localeCompare(b));
    await page.setViewportSize({ width: 5 * 412 + 6 * 24, height: 2 * 915 + 3 * 24 });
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
