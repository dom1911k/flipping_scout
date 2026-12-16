// Builds docs/mockups.html: the mock-ups in the "Logbook" look, as one self-contained file
// (fonts inside, no internet needed). Made-up data only. Run: npm run mockups
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const font = (family, file, weight) =>
  `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${readFileSync(new URL(`node_modules/@fontsource/${file}`, root)).toString('base64')}) format('woff2');font-weight:${weight}}`;
const FONTS = [400, 500, 600]
  .flatMap((w) => [
    font('Plex Sans', `ibm-plex-sans/files/ibm-plex-sans-latin-${w}-normal.woff2`, w),
    font('Plex Mono', `ibm-plex-mono/files/ibm-plex-mono-latin-${w}-normal.woff2`, w),
  ])
  .join('\n');

// ---- Icons: only the few the log uses (the same lucide icons as the app) ----
const iconData = {};
for (const n of ['settings', 'chevron-left', 'chevron-right', 'minus', 'plus', 'scan-barcode', 'pencil'])
  iconData[n] = (await import(new URL(`node_modules/lucide-react/dist/esm/icons/${n}.mjs`, root))).__iconData.node;
const icon = (name, size = 22, sw = 1.6) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="square" aria-hidden="true">${iconData[name]
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`;

// ---- Your plates: one pair of each, in their own colours. Side view, roughly to scale. ----
const PLATES = {
  15: { c: '#f2c200', h: 62, w: 11, name: 'yellow' },
  10: { c: '#2b9a52', h: 62, w: 9, name: 'green' },
  5: { c: '#d9312b', h: 46, w: 8, name: 'red' },
  2.5: { c: '#2a62d4', h: 34, w: 6, name: 'blue' },
  1.25: { c: '#1d1d1c', h: 26, w: 5, name: 'black' },
};
/** One sleeve of the bar, from the collar outwards. Plates to put on get an orange mark below. */
function sleeve(plates) {
  let x = 31;
  const parts = plates.map(({ kg, add }) => {
    const p = PLATES[kg];
    const r = `<rect x="${x}" y="${36 - p.h / 2}" width="${p.w}" height="${p.h}" fill="${p.c}" stroke="var(--ink)" stroke-width="1"/>${
      add ? `<rect x="${x - 1}" y="72" width="${p.w + 2}" height="4" fill="var(--accent)"/>` : ''
    }`;
    x += p.w + 2.5;
    return r;
  });
  // Shaft, collar, then the sleeve the plates sit on.
  return `<svg class="sleeve" width="150" height="112" viewBox="0 0 104 78" aria-hidden="true"><rect x="0" y="34" width="22" height="4" fill="var(--ink)"/><rect x="22" y="27" width="6" height="18" fill="var(--ink)"/><rect x="28" y="32.5" width="75" height="7" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.2"/>${parts.join('')}</svg>`;
}
/** The plate change, each side: what comes off, then what goes on. */
const change = (off, on) =>
  `<div class="chg">${off ? `<span>Off</span><b>${off}</b>` : ''}<span>On</span><b>${on}</b><small>each side</small></div>`;

/** Big monospaced numbers: pull the point, comma or colon in, so “82.4” reads as one number. */
const tn = (s) => String(s).replace(/([.,:])/g, '<span class="p">$1</span>');

// ---- Building blocks ----
const status = (time) => `<div class="status"><span>${time}</span><span class="sicons">
  <svg width="16" height="12" viewBox="0 0 16 12"><path d="M1 11h2V8H1zM5 11h2V6H5zM9 11h2V3H9zM13 11h2V0h-2z" fill="currentColor"/></svg>
  <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 0.8 4.3a10.2 10.2 0 0 1 14.4 0z" fill="currentColor"/></svg>
  <svg width="22" height="12" viewBox="0 0 22 12"><rect x="0.5" y="0.5" width="18" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="2" y="2" width="12" height="8" rx="1.5" fill="currentColor"/><rect x="19.5" y="4" width="2" height="4" rx="1" fill="currentColor"/></svg>
</span></div>`;

const tabs = (active) =>
  `<nav class="tabs">${['Today', 'Train', 'Eat', 'Progress'].map((t) => `<span class="${t.toLowerCase() === active ? 'on' : ''}">${t}</span>`).join('')}</nav>`;

function phone({ time, tab, body, cls = '' }) {
  return `<div class="phone ${cls}">${status(time)}<div class="screen ${tab ? '' : 'notabs'}">${body}</div>${tab ? tabs(tab) : ''}<div class="gesture"><i></i></div></div>`;
}

const head = (meta, title) => `<header class="top"><span class="meta">${meta}</span><span class="gear">${icon('settings', 23, 1.5)}</span></header><h1>${title}</h1>`;

const week = (filled, of = 4) =>
  `<span class="week">Sessions ${Array.from({ length: of }, (_, i) => `<i class="${i < filled ? 'f' : ''}"></i>`).join('')}<b>${filled} of ${of}</b></span>`;
const phase = (filled) => `<div class="phase"><span><b>Cut</b> · week 3 of 8</span>${week(filled)}</div>`;

const sec = (n, label, right, body, cls = '') =>
  `<section class="sec ${cls}"><div class="label">${n ? `<span class="n">${n}</span>` : ''}<span class="t">${label}</span>${right ? `<span class="r">${right}</span>` : ''}</div>${body}</section>`;

/** Something finished, shrunk to one line. */
const done = (label, value) => `<div class="done"><span class="ck">✓</span><span class="t">${label}</span><span class="v">${value}</span></div>`;

const btn = (text, kind = '', cls = '') => `<button class="btn ${kind} ${cls}">${text}</button>`;
/** Orange only for the one next thing on a screen; other confirmations are solid ink. */
const answer = (kind = 'primary') => `<div class="row">${btn('Ate it', kind, 'grow')}${btn('Change')}${btn('Skipped', 'ghost')}</div>`;
const food = (kcal, protein) => `<p class="data">${tn(kcal)} kcal<i>/</i>${protein} g protein</p>`;

const stepper = (value, unit) =>
  `<div class="step"><button>${icon('minus', 22, 1.8)}</button><div class="num"><b>${tn(value)}</b><span>${unit}</span></div><button>${icon('plus', 22, 1.8)}</button></div>`;
const bigStep = (value, unit, cls = '') =>
  `<div class="big ${cls}"><button>${icon('minus', 28, 1.8)}</button><div><b>${tn(value)}</b><span>${unit}</span></div><button>${icon('plus', 28, 1.8)}</button></div>`;

const TOOLS = `<div class="tools"><span>Pain</span><span>Swap</span><span>Skip</span><span>Note</span><span>+ Set</span></div>`;
const workoutTop = (title, segs, where) =>
  `<header class="wtop"><span class="back">${icon('chevron-left', 24, 1.6)}</span><span class="meta strong">${title}</span>${btn('Finish here', '', 'small')}</header>
  <div class="segs">${segs.map((p) => `<i>${p ? `<em style="width:${p}%"></em>` : ''}</i>`).join('')}</div>
  <div class="wmeta">${where}</div>`;

/** Rest timer track: a ruler with a tick every 30 s and the minutes written under it. */
function ruler(totalS, leftS) {
  const W = 376;
  const done = ((totalS - leftS) / totalS) * W;
  const ticks = [];
  for (let s = 0; s <= totalS; s += 30) {
    const x = Math.min(W - 0.75, Math.max(0.75, (s / totalS) * W));
    const min = s % 60 === 0;
    ticks.push(`<line x1="${x}" x2="${x}" y1="12" y2="${min ? 22 : 18}" stroke="var(--ink)" stroke-width="1.5"/>`);
    if (min) ticks.push(`<text x="${x}" y="36" text-anchor="${s === 0 ? 'start' : s === totalS ? 'end' : 'middle'}">${s / 60}${s === totalS ? ' min' : ''}</text>`);
  }
  return `<svg class="ruler" width="${W}" height="40" viewBox="0 0 ${W} 40" aria-hidden="true"><rect x="0" y="2" width="${W}" height="10" fill="var(--fill)"/><rect x="0" y="2" width="${done}" height="10" fill="var(--accent)"/><line x1="0" x2="${W}" y1="12" y2="12" stroke="var(--ink)" stroke-width="1.5"/>${ticks.join('')}</svg>`;
}

/** A day total: neutral ink bar, the calorie band or protein minimum marked on it. Scale: target at 85 %. */
function meter(value, target, kind) {
  const max = target / 0.85;
  const pct = (v) => `${((v / max) * 100).toFixed(1)}%`;
  const mark =
    kind === 'band'
      ? `<b class="band" style="left:${pct(target * 0.95)};width:${(((target * 0.1) / max) * 100).toFixed(1)}%"></b>`
      : `<b class="min" style="left:${pct(target)}"></b>`;
  return `<div class="meter"><i style="width:${pct(value)}"></i>${mark}</div>`;
}

// ---- The screens ----
const S = {};

S.morning = () =>
  phone({
    time: '07:42',
    tab: 'today',
    body: `${head('Wed 16 Dec', 'Today')}${phase(2)}
  ${sec('01', 'Weigh-in', 'trend 82.7 kg', `${stepper('82.4', 'kg')}${btn('Save', 'primary', 'w')}<p class="fine">Filled in with yesterday’s. Inside this week’s band.</p>`)}
  ${sec('02', 'Breakfast · usual', '09:00', `<p class="text">Skyr, oats, blueberries, coffee with milk</p>${food(520, 38)}${answer('solid')}`)}
  ${sec('03', 'Training', '18:30', `<p class="text"><b>Upper A</b>, full session, about 55 min.</p>`, 'last')}`,
  });

S.evening = () =>
  phone({
    time: '20:15',
    tab: 'today',
    body: `${head('Wed 16 Dec', 'Today')}${phase(3)}
  <div class="donelist">${done('Weigh-in', '82.4 kg')}${done('Breakfast, lunch, snack', '1,580 kcal · 117 g')}${done('Upper A · full', 'bench 75 × 5, +2.5')}</div>
  ${sec('01', 'Dinner', 'planned at 12:20', `<p class="text">Korean beef and rice, 40% of the pot</p>${food(740, 48)}${answer()}`)}
  ${sec('', 'With dinner', '', `<p class="text">About 2,320 kcal and 165 g protein: right where today should be.</p>`, 'last')}`,
  });

S.rest = () =>
  phone({
    time: '12:40',
    tab: 'today',
    body: `${head('Thu 17 Dec', 'Today')}${phase(3)}
  <div class="donelist">${done('Weigh-in', '82.3 kg')}${done('Usual breakfast', '520 kcal · 38 g')}</div>
  ${sec('01', 'Lunch', '13:00', `<p class="text">Around 650 kcal and 40 g protein.</p>${btn(`${icon('scan-barcode', 20, 1.8)} Scan a pack`, 'primary', 'w bigb')}<div class="row">${btn('My meals', '', 'grow')}${btn('Rough guess', '', 'grow')}</div>`)}
  ${sec('02', 'Rest day', '', `<p class="text">Next: <b>Lower A</b>, probably tomorrow.</p>${btn('Train today anyway', 'ghost', 'left')}`, 'last')}`,
  });

S.set = () =>
  phone({
    time: '18:41',
    body: `${workoutTop('Upper A · full', [30, 0, 0, 0, 0], 'Exercise 1 of 5 · about 46 min left')}
  <h1 class="ex">Bench press</h1>
  <p class="kv"><span>Why</span>Last time 6 reps with 2 in reserve, the top of the range. So +2.5 kg.</p>
  <p class="kv"><span>Set-up</span>Pins at hole 7 · bench at the tape · index finger on the ring</p>
  <p class="kv dim"><span>Warm-up</span>✓ 20×10 · 30×5 · 45×3 · 60×2</p>
  <section class="set">
    <div class="label"><span class="n">1/3</span><span class="t">Heavy set</span><span class="r">last 72.5 × 6</span></div>
    ${bigStep('75', 'kg with bar')}
    ${bigStep('5', 'reps · aim 4–6', 'reps')}
    <div class="plates">${sleeve([{ kg: 15 }, { kg: 10, add: 1 }, { kg: 2.5, add: 1 }])}${change('5', '10 + 2.5')}</div>
  </section>
  <p class="kv"><span>Next</span>2 lighter sets · 67.5 kg × 6–8</p>
  ${TOOLS}
  <button class="done-btn">Done as planned<small>75 kg × 5</small></button>`,
  });

S.restTimer = () =>
  phone({
    time: '18:44',
    body: `${workoutTop('Upper A · full', [45, 0, 0, 0, 0], 'Exercise 1 of 5 · about 44 min left')}
  <section class="timer">
    <div class="label"><span class="t">Rest</span><span class="r">of 3:00</span></div>
    <b>${tn('2:14')}</b>
    ${ruler(180, 134)}
    <div class="row">${btn('+30 s', '', 'grow bigb nocase')}${btn('Skip rest', '', 'grow bigb')}</div>
  </section>
  ${sec('', 'How many more could you have done?', '', `<p class="fine">Heavy set: 75 kg × 5</p><div class="chips">${['0', '1', '2', '3', '4', '5+'].map((x) => `<span class="${x === '2' ? 'on' : ''}">${x}</span>`).join('')}</div>`)}
  ${sec('', 'Next', 'lighter set 1 of 2', `<p class="text">67.5 kg × 6–8</p><div class="plates">${sleeve([{ kg: 15 }, { kg: 5, add: 1 }, { kg: 2.5, add: 1 }, { kg: 1.25, add: 1 }])}${change('10 + 2.5', '5 + 2.5 + 1.25')}</div>`, 'last')}
  <p class="fine center">Screen off is fine: it buzzes and chimes when it’s time.</p>`,
  });

S.superset = () =>
  phone({
    time: '19:02',
    body: `${workoutTop('Upper A · full', [100, 100, 60, 0, 0], 'Superset A · round 2 of 3 · about 27 min left')}
  <h1 class="ex">Superset A</h1>
  <p class="kv"><span>Pair</span>Pull-up bar and bench stay where they are. Rest after the pair: 90 s.</p>
  <section class="set">
    <div class="label"><span class="n">A1</span><span class="t">Pull-up · <i class="band sm" style="background:#2b9a52"></i> green band</span><span class="r">now</span></div>
    ${bigStep('8', 'reps · aim 6–10', 'reps')}
    <p class="prev">Round 1: 8 reps, 3 in reserve</p>
  </section>
  <section class="sec">
    <div class="label"><span class="n">A2</span><span class="t">Seated dumbbell press</span><span class="r">next</span></div>
    <p class="text"><b>16 kg</b> in each hand × <b>12</b></p>
    <p class="fine">Round 1: 16 kg × 12</p>
  </section>
  ${TOOLS}
  <button class="done-btn">Done as planned<small>8 reps, then A2</small></button>`,
  });

const meal = (name, time, items, state = '') => `<div class="meal ${state}">
  <div class="mh"><span class="t">${name}</span><span class="r">${time}</span></div>
  ${items.map(([n, k, p, est]) => `<div class="it"><span>${est ? '<i class="est">~</i>' : ''}${n}</span><span class="v">${k} · ${p}</span></div>`).join('')}
</div>`;

S.eat = () =>
  phone({
    time: '15:10',
    tab: 'eat',
    body: `<header class="top"><span class="day">${icon('chevron-left', 20, 1.6)}<span class="meta">Wed 16 Dec</span>${icon('chevron-right', 20, 1.6)}</span><span class="gear">${icon('settings', 23, 1.5)}</span></header><h1>Eat</h1>
  ${sec('01', 'Next: snack', '16:30', `<p class="fine">Aim for around 270 kcal and 20 g protein.</p><p class="text">Usual snack: Skyr with honey</p>${food(250, 22)}${answer()}`)}
  <section class="sec totals">
    <div class="tl"><span class="label">Calories</span><span><b>1,330</b> kcal of about 2,250</span></div>${meter(1330, 2250, 'band')}
    <div class="tl"><span class="label">Protein</span><span><b>95</b> g of at least 165</span></div>${meter(95, 165, 'min')}
  </section>
  <div class="meals">
    <div class="mcols"><span>Meals</span><span>kcal · protein g</span></div>
    ${meal('Breakfast', '09:05 ✓', [['Usual breakfast', 520, 38]])}
    ${meal('Lunch', '13:10 ✓', [['Chicken and rice bowl, whole pack', 610, 42], ['Protein drink, half', 120, 15], ['Apple', 80, 0, true]])}
    ${meal('Dinner', 'planned 19:30', [['Korean beef and rice, 40% of the pot', 740, 48]], 'planned')}
    ${meal('Between meals', '', [])}
  </div>
  <button class="fab" aria-label="Add">${icon('plus', 30, 2)}</button>`,
  });

// Same drawing as the launcher icon: the round mask shows the middle 72 of its 108 units.
const LOGO = `<svg width="88" height="88" viewBox="18 18 72 72" aria-hidden="true"><circle cx="54" cy="54" r="36" fill="var(--accent)"/><g fill="#121212"><rect x="26" y="52" width="56" height="4"/><rect x="34" y="37" width="7" height="34"/><rect x="43" y="42" width="5" height="24"/><rect x="60" y="42" width="5" height="24"/><rect x="67" y="37" width="7" height="34"/></g></svg>`;

S.welcome = () =>
  phone({
    time: '07:30',
    body: `<div class="welcome">
    ${LOGO}
    <h1 class="word">Rack</h1>
    <p class="text">Training, food and weight, steered by the phase you’re in.</p>
    <p class="fine">Everything stays on this phone.</p>
  </div>
  <div class="bottom">
    <div class="label"><span class="t">About 3 minutes to your first workout</span></div>
    ${btn('Start fresh', 'primary', 'w bigb')}
    ${btn('Restore from a backup', '', 'w bigb')}
  </div>`,
  });

const seg = (opts, on) => `<div class="seg">${opts.map((o) => `<span class="${o === on ? 'on' : ''}">${o}</span>`).join('')}</div>`;
const plateTile = (kg, n) =>
  `<div class="ptile"><i style="background:${PLATES[kg].c};height:${PLATES[kg].h / 2}px"></i><b>${tn(kg)}</b><span class="mini"><em>${icon('minus', 18, 1.8)}</em><u>${n}</u><em>${icon('plus', 18, 1.8)}</em></span></div>`;

S.gym = () =>
  phone({
    time: '07:31',
    cls: 'tight',
    body: `<header class="wtop"><span class="back">${icon('chevron-left', 24, 1.6)}</span><span class="meta strong">Quick start · 2 of 4</span></header>
  <div class="segs">${[100, 100, 0, 0].map((p) => `<i>${p ? `<em style="width:${p}%"></em>` : ''}</i>`).join('')}</div>
  <h1>Your gym</h1>
  <p class="fine">Set up for your home gym. Change only what’s different.</p>
  <div class="q"><span class="label t">Cage, safety bars</span>${seg(['Yes', 'No'], 'Yes')}</div>
  <div class="q"><span class="label t">Pull-up bar</span>${seg(['Yes', 'No'], 'Yes')}</div>
  <div class="q col"><span class="label t">Bench</span>${seg(['None', 'Flat', 'Adjustable'], 'Adjustable')}</div>
  <div class="q"><span class="label t">Barbell</span><span class="kv2"><b>20 kg</b>${icon('pencil', 16, 1.6)}</span></div>
  <div class="q col"><div class="label"><span class="t">Plates</span><span class="r">kg · pairs</span></div><div class="pgrid">${[15, 10, 5, 2.5, 1.25].map((kg) => plateTile(kg, 1)).join('')}<div class="ptile other">+ Other plate</div></div></div>
  <div class="q"><span class="label t">Dumbbells</span><span class="kv2">Adjustable, 2.5–24 kg ${icon('pencil', 16, 1.6)}</span></div>
  <div class="q"><span class="label t">Bands</span><span class="kv2"><i class="band" style="background:#2b9a52"></i><i class="band" style="background:#d9312b"></i><i class="band" style="background:#121212"></i>Green, red, black ${icon('pencil', 16, 1.6)}</span></div>
  <div class="bottom">${btn('Next', 'primary', 'w bigb')}${btn('Finish the details later', 'ghost', 'w')}</div>`,
  });

// ---- Page ----
const pair = (key, title, caption) => `<figure class="pair">
  <div class="phones">${S[key]()}${S[key]().replace('class="phone ', 'class="phone dark ')}</div>
  <figcaption><h3>${title}</h3>${caption}</figcaption>
</figure>`;

const CSS = `${FONTS}
*{box-sizing:border-box}
body{margin:0;background:#e4e4df;color:#121212;font-family:'Plex Sans',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.page{max-width:1000px;margin:0 auto;padding:40px 24px 80px}
.page>header h1{font:600 44px/1 'Plex Sans';letter-spacing:-.035em;margin:0 0 14px}
.page>header p{font-size:16px;line-height:1.55;color:#3d3d39;max-width:740px;margin:6px 0}
.legend{display:flex;gap:10px 16px;flex-wrap:wrap;margin:18px 0 0}
.sw{display:flex;align-items:center;gap:8px;font:500 13px 'Plex Mono';color:#3d3d39}
.sw i{width:26px;height:26px;border:1px solid #0003}
h2.group{font:600 30px 'Plex Sans';letter-spacing:-.02em;margin:56px 0 4px;border-top:2px solid #121212;padding-top:14px}
p.groupnote{color:#3d3d39;margin:0 0 16px;font-size:15px}
.pair{margin:24px 0 40px}
.phones{display:flex;gap:28px;flex-wrap:wrap}
figcaption{max-width:860px;margin-top:14px;font-size:15px;line-height:1.55;color:#2b2b28}
figcaption h3{font:600 12px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px}
figcaption ul{margin:6px 0 0;padding-left:20px}

/* ---- The phone ---- */
.phone{--bg:#f4f4f1;--fill:#e8e8e3;--rule:#d3d3cc;--ink:#121212;--soft:#5c5c57;--accent:#ff5b1f;--on:#121212;
  width:412px;height:915px;border-radius:36px;overflow:hidden;position:relative;background:var(--bg);color:var(--ink);
  box-shadow:0 0 0 10px #161616,0 18px 40px #0003;margin:10px;flex:none;font-size:15px;font-feature-settings:'kern'}
.phone.dark{--bg:#0e0e0d;--fill:#1b1b1a;--rule:#2e2e2c;--ink:#ecece8;--soft:#a6a69f;--accent:#ff6a2e;--on:#0e0e0d}
.status{height:34px;display:flex;justify-content:space-between;align-items:center;padding:6px 26px 0;font:600 14px system-ui,sans-serif}
.sicons{display:flex;gap:6px;align-items:center}
.screen{position:absolute;top:34px;left:0;right:0;bottom:86px;padding:6px 18px 0;overflow:hidden;display:flex;flex-direction:column}
.screen.notabs{bottom:20px}
.gesture{position:absolute;bottom:0;left:0;right:0;height:20px;display:flex;justify-content:center;align-items:center}
.gesture i{width:108px;height:4px;border-radius:2px;background:var(--ink);opacity:.35}
.tabs{position:absolute;bottom:20px;left:0;right:0;height:66px;display:flex;border-top:2px solid var(--ink);background:var(--bg)}
.tabs span{flex:1;display:flex;align-items:center;justify-content:center;font:600 12px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;color:var(--soft);position:relative}
.tabs span.on{color:var(--ink)}.tabs span.on::before{content:'';position:absolute;top:-2px;left:18%;right:18%;height:5px;background:var(--accent)}
h1,h3,p{margin:0}
h1{font:600 44px/1 'Plex Sans';letter-spacing:-.035em;padding-bottom:14px;border-bottom:2px solid var(--ink)}
h1.ex{font-size:36px;padding:2px 0 10px;border-bottom:0}
.mono{font-family:'Plex Mono';font-weight:600}
.p{margin:0 -.1em}
.meta{font:500 12px 'Plex Mono';letter-spacing:.08em;color:var(--soft);text-transform:uppercase}
.meta.strong{color:var(--ink);font-weight:600;flex:1;padding-left:2px}
.top{display:flex;justify-content:space-between;align-items:center;min-height:48px}
.gear{width:44px;height:44px;display:flex;align-items:center;justify-content:flex-end}
.day{display:flex;align-items:center;gap:10px;margin-left:-4px}.day svg{color:var(--ink)}
.label{display:flex;align-items:baseline;gap:10px;font:600 12px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase}
.label .n{background:var(--ink);color:var(--bg);padding:2px 5px 1px;letter-spacing:.04em;align-self:center}
.label .t{flex:1;min-width:0}
.label .r{color:var(--soft);font-weight:500;text-transform:none;letter-spacing:0;font-size:13px}
.phase{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--rule);padding:11px 0;font:500 12px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase}
.phase b{font-weight:600}
.week{display:flex;align-items:center;gap:5px;color:var(--soft)}.week i{width:11px;height:11px;border:1.5px solid var(--ink)}.week i:first-of-type{margin-left:4px}.week i.f{background:var(--ink)}.week b{margin-left:5px;color:var(--ink)}
.sec{border-bottom:1px solid var(--rule);padding:16px 0 18px;display:flex;flex-direction:column;gap:12px}
.sec.last{border:0}
.donelist{display:flex;flex-direction:column}
.done{display:flex;align-items:baseline;gap:10px;padding:11px 0 10px;border-bottom:1px solid var(--rule);font:500 12px 'Plex Mono';letter-spacing:.08em}
.done .ck{font-weight:600}.done .t{flex:1;text-transform:uppercase}.done .v{color:var(--soft);font-size:13px;letter-spacing:0}
.step{display:flex;align-items:center;justify-content:space-between}
.step button,.big button{width:56px;height:56px;border:1.5px solid var(--ink);background:none;color:var(--ink);display:flex;align-items:center;justify-content:center;padding:0}
.num{display:flex;align-items:baseline;gap:8px}.num b{font:500 66px/1 'Plex Mono';letter-spacing:-.04em}.num span{font:500 15px 'Plex Mono';color:var(--soft)}
.btn{font:600 13px 'Plex Mono';letter-spacing:.07em;text-transform:uppercase;min-height:52px;border:1.5px solid var(--ink);background:none;color:var(--ink);padding:0 16px;display:inline-flex;align-items:center;justify-content:center;gap:8px}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--on)}
.btn.solid{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.btn.ghost{border-color:transparent;text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:5px}
.btn.small{min-height:40px;font-size:12px;padding:0 10px}
.btn.bigb{min-height:60px;font-size:14.5px}
.btn.left{justify-content:flex-start;padding:0;min-height:44px}
.btn.nocase{text-transform:none}
.btn.w{width:100%}
.row{display:flex;gap:8px}.grow{flex:1}
.text{font:400 18px/1.35 'Plex Sans';letter-spacing:-.005em}.text b{font-weight:600}
.data{font:500 14.5px 'Plex Mono'}.data i{font-style:normal;color:var(--soft);margin:0 8px}
.fine{font:400 14.5px/1.45 'Plex Sans';color:var(--soft)}
.center{text-align:center}
/* workout */
.wtop{display:flex;align-items:center;margin:2px -4px 8px;min-height:44px}
.back{width:38px;height:44px;display:flex;align-items:center}
.segs{display:flex;gap:4px;margin-bottom:8px}.segs i{flex:1;height:6px;background:var(--fill);position:relative}.segs em{position:absolute;inset:0 auto 0 0;background:var(--accent)}
.wmeta{font:500 13px 'Plex Mono';color:var(--soft)}
.kv{display:flex;gap:10px;font:400 14.5px/1.4 'Plex Sans';padding:7px 0;border-top:1px solid var(--rule)}
.kv span{flex:none;width:70px;font:600 11px/1.95 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;color:var(--soft)}
.kv.dim{color:var(--soft);font-family:'Plex Mono';font-size:13.5px}
.set{border-top:2px solid var(--ink);border-bottom:2px solid var(--ink);padding:12px 0 10px;margin:4px 0 2px;display:flex;flex-direction:column;gap:6px}
.big{display:flex;align-items:center;justify-content:space-between}
.big button{width:64px;height:64px}
.big>div{display:flex;flex-direction:column;align-items:center}
.big b{font:500 104px/.95 'Plex Mono';letter-spacing:-.06em}
.big.reps b{font-size:76px}
.big span{font:500 13.5px 'Plex Mono';color:var(--soft)}
.prev{text-align:center;font:500 13px 'Plex Mono';color:var(--soft)}
.plates{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--rule);padding-top:4px}
.sec .plates{border-top:0;padding-top:0}
.chg{display:grid;grid-template-columns:auto auto;align-items:baseline;gap:3px 10px;padding-right:2px}
.chg b{font:600 18px 'Plex Mono'}
.chg span{font:600 11px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;color:var(--soft);text-align:right}
.chg small{grid-column:2;font:500 12.5px 'Plex Mono';color:var(--soft);margin-top:2px}
.tools{display:flex;border:1.5px solid var(--ink);margin-top:auto}
.tools span{flex:1;height:56px;display:flex;align-items:center;justify-content:center;font:600 12px 'Plex Mono';letter-spacing:.07em;text-transform:uppercase;border-left:1.5px solid var(--ink)}
.tools span:first-child{border:0}
.done-btn{margin:8px 0 6px;min-height:76px;border:0;background:var(--accent);color:var(--on);font:600 22px 'Plex Sans';letter-spacing:-.015em;display:flex;flex-direction:column;align-items:center;justify-content:center}
.done-btn small{font:500 13.5px 'Plex Mono';margin-top:3px}
.timer{border-bottom:2px solid var(--ink);padding:10px 0 16px;display:flex;flex-direction:column;gap:8px}
.timer>b{font:500 112px/1 'Plex Mono';letter-spacing:-.06em;text-align:center}
.ruler{display:block;margin-bottom:4px}.ruler text{font:500 11px 'Plex Mono';fill:var(--soft)}
.chips{display:flex;gap:6px}
.chips span{flex:1;height:56px;border:1.5px solid var(--ink);display:flex;align-items:center;justify-content:center;font:500 22px 'Plex Mono'}
.chips span.on{background:var(--accent);border-color:var(--accent);color:var(--on)}
/* eat */
.totals{gap:8px}
.tl{display:flex;justify-content:space-between;align-items:baseline;font:400 14.5px 'Plex Sans';color:var(--soft)}.tl b{font:600 15px 'Plex Mono';color:var(--ink)}
.tl .label{color:var(--ink)}
.meter{position:relative;height:6px;background:var(--fill);margin:2px 0 8px}
.meter i{position:absolute;inset:0 auto 0 0;background:var(--ink)}
.meter .band{position:absolute;top:-5px;bottom:-5px;border:1.5px solid var(--ink);border-width:0 1.5px;background:repeating-linear-gradient(135deg,var(--soft) 0 1px,transparent 1px 4px)}
.meter .min{position:absolute;top:-5px;bottom:-5px;width:2px;margin-left:-1px;background:var(--ink)}
.meals{display:flex;flex-direction:column}
.mcols{display:flex;justify-content:space-between;align-items:baseline;font:500 12.5px 'Plex Mono';color:var(--soft);padding:12px 0 5px;border-bottom:2px solid var(--ink)}
.mcols span:first-child{font:600 12px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;color:var(--ink)}
.meal{border-bottom:1px solid var(--rule);padding:9px 0}
.mh{display:flex;justify-content:space-between;align-items:baseline;font:600 12px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase}.mh .r{color:var(--soft);font-weight:500;font-size:12.5px;text-transform:none;letter-spacing:0}
.it{display:flex;justify-content:space-between;gap:10px;font:400 14.5px/1.35 'Plex Sans';margin-top:4px}.it .v{font:500 13.5px 'Plex Mono';white-space:nowrap}
.meal.planned .it{color:var(--soft)}
.est{font-style:normal;font-family:'Plex Mono';font-weight:600;margin-right:4px}
.fab{position:absolute;right:18px;bottom:14px;width:64px;height:64px;border:0;background:var(--ink);color:var(--bg);display:flex;align-items:center;justify-content:center}
/* quick start */
.welcome{flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px}
.word{font-size:96px;letter-spacing:-.05em;padding-bottom:16px;margin-top:10px}
.bottom{margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-bottom:12px}
.tight h1{font-size:40px;padding:8px 0 10px;border:0}
.tight .fine{margin-bottom:8px}
.q{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--rule);padding:8px 0}
.q.col{flex-direction:column;align-items:stretch}
.seg{display:flex;border:1.5px solid var(--ink)}
.seg span{flex:1;min-width:58px;min-height:44px;padding:0 12px;display:flex;align-items:center;justify-content:center;font:600 12px 'Plex Mono';letter-spacing:.07em;text-transform:uppercase;border-left:1.5px solid var(--ink)}
.seg span:first-child{border-left:0}
.seg span.on{background:var(--ink);color:var(--bg)}
.kv2{display:flex;align-items:center;gap:6px;font:400 15px 'Plex Sans'}.kv2 b{font:600 15px 'Plex Mono'}
.band{width:10px;height:18px;border:1px solid var(--ink);display:inline-block}.band.sm{width:9px;height:13px;vertical-align:-1px}
.pgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.ptile{display:flex;align-items:center;gap:9px;border:1px solid var(--rule);padding:3px 3px 3px 9px;min-height:48px}
.ptile>i{width:8px;border:1px solid var(--ink);flex:none}
.ptile b{font:600 16px 'Plex Mono';flex:1}
.ptile.other{justify-content:center;border-style:dashed;border-color:var(--soft);font:600 12px 'Plex Mono';letter-spacing:.07em;text-transform:uppercase;color:var(--soft)}
.mini{display:flex;align-items:center;gap:4px}.mini em{width:40px;height:40px;background:var(--fill);display:flex;align-items:center;justify-content:center}.mini u{text-decoration:none;font:600 16px 'Plex Mono';min-width:16px;text-align:center}
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rack · mock-ups</title><style>${CSS}</style></head>
<body><div class="page">
<header>
  <h1>Rack · mock-ups</h1>
  <p>The “Logbook” look. Made-up data, at Pixel 9 size (412 × 915), each screen in light and dark. They show the look and how the main screens behave; details will move while each stage is built. The app itself already uses this look.</p>
  <p>A printed training log: black on off-white, ruled lines instead of cards, numbers in IBM Plex Mono, text in IBM Plex Sans, square corners. One loud colour, signal orange, always as a fill with black text on it. Plates are drawn in the colours of your own: one pair each of 15, 10, 5, 2.5 and 1.25 kg. A word or a mark always says what a colour says.</p>
  <div class="legend">
    <span class="sw"><i style="background:#f4f4f1"></i>Paper</span><span class="sw"><i style="background:#121212"></i>Ink</span><span class="sw"><i style="background:#ff5b1f"></i>Signal orange</span><span class="sw"><i style="background:#0e0e0d"></i>Night</span>
    ${Object.entries(PLATES).sort((a, b) => b[0] - a[0]).map(([kg, p]) => `<span class="sw"><i style="background:${p.c}"></i>${kg} kg ${p.name}</span>`).join('')}
  </div>
</header>

<h2 class="group">Today</h2>
<p class="groupnote">One obvious next thing, never more than 3 open sections. The phase and the week’s sessions are always at the top.</p>
${pair('morning', 'Morning', `<ul><li>Weigh-in first, filled in with yesterday’s number: nudge it by 0.1 and Save. <b>1–3 taps</b> (budget 3) if within 0.2 kg of yesterday; otherwise tap the number and type it.</li><li>Usual breakfast ready to confirm: <b>1 tap</b> on Ate it. Skipped is real information, so it has its own button.</li><li>Orange marks the one next thing on a screen (here: Save). Other confirmations are solid black.</li><li>What today is (training or rest), in one line.</li></ul>`)}
${pair('evening', 'Evening', `<ul><li>What’s done shrinks to one ruled line each, with the session’s result (heavy bench went up 2.5 kg today).</li><li>Dinner was planned at noon, so confirming it is <b>1 tap</b>.</li><li>What’s left, in one sentence. No percentages, no colours for over or under.</li></ul>`)}
${pair('rest', 'Rest day, at lunchtime', `<ul><li>Lunch with its target and the scan button on top. A pack you had before: <b>tap, scan, then 1 tap</b> on the amount it remembers (budget 3 plus the scan).</li><li>“Rest day. Next: Lower A, probably tomorrow.” The queue never makes a session overdue.</li></ul>`)}

<h2 class="group">The workout screen</h2>
<p class="groupnote">One exercise at a time, numbers you can read from the floor, the main button always at the bottom, buttons of 56 dp and more.</p>
${pair('set', 'A set', `<ul><li><b>1 tap</b> on Done as planned logs the set and starts the rest timer.</li><li>− and + only step to weights your plates can make; holding them goes faster, tapping the number lets you type.</li><li>Above: why today’s weight is what it is, your set-up note and the warm-up. Below: the bar in your plates’ colours. Coming from the last warm-up at 60 kg (15 + 5 each side), the 5 comes off and 10 + 2.5 go on; the plates to put on are marked in orange.</li><li>Finish here is always there and never asks “are you sure?”.</li></ul>`)}
${pair('restTimer', 'Resting', `<ul><li>The question after the heavy set, as 6 big buttons. It’s only asked after the heavy set, calibration sets and an exercise’s last set.</li><li>The timer keeps going with the screen off, with +30 s and Skip in the notification too. The bar under it is a ruler: a tick every 30 seconds.</li><li>The next set and its plate change are already on screen. With your plates, 67.5 kg can only be 15 + 5 + 2.5 + 1.25 each side, so going down from 75 means taking the 10 and 2.5 off and putting 5, 2.5 and 1.25 on.</li></ul>`)}
${pair('superset', 'A superset', `<ul><li>Switches between the two exercises by itself and rests after the pair.</li><li>Paired so nothing needs setting up twice: pull-up bar and bench stay put.</li><li>The assisted pull-up gets harder with a lighter band once all rounds reach the top of the range.</li></ul>`)}

<h2 class="group">Eat</h2>
<p class="groupnote">Built around your meal times: the next meal first, then the day so far, then the day by meal.</p>
${pair('eat', 'Eat, mid-afternoon', `<ul><li>The next meal with its usual version ready to confirm: <b>1 tap</b>.</li><li>Totals as plain numbers with a neutral black bar. Calories aim at a band (about 2,250, the hatched part is ±5 %); protein at a minimum (the line at 165 g).</li><li>Planned meals are greyed until you confirm them; a “~” marks an estimate.</li><li>The + picks the meal from the time of day and never asks first. A saved meal: <b>+, My meals, the meal = 3 taps</b>.</li></ul>`)}

<h2 class="group">Quick start</h2>
<p class="groupnote">Four short screens, one question each, back always works. First workout within 3 minutes.</p>
${pair('welcome', 'First screen', `<ul><li>Start fresh, or restore a backup (for a new phone).</li></ul>`)}
${pair('gym', 'Step 2 of 4: your gym', `<ul><li>Already set to your gym: a 20 kg bar and one pair each of 15, 10, 5, 2.5 and 1.25 kg plates. Plates are counted in pairs.</li><li>Each plate has its colour (yellow, green, red, blue, black); tap the colour to change it. That’s what the plate drawing on the workout screen uses.</li><li>“Finish the details later” is always there. A second profile (“Travel: bands only”) can be added any time.</li></ul>`)}
</div></body></html>`;

writeFileSync(new URL('docs/mockups.html', root), html);
console.log(`docs/mockups.html written (${Math.round(html.length / 1024)} KB)`);
