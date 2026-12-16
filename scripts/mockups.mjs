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

// ---- Plates in competition colours, as on your own plates. Side view, roughly to scale. ----
const PLATES = {
  25: { c: '#d9312b', h: 62, w: 13 },
  20: { c: '#2a62d4', h: 62, w: 12 },
  15: { c: '#f2c200', h: 62, w: 10 },
  10: { c: '#2b9a52', h: 62, w: 8 },
  5: { c: '#f2f1ec', h: 42, w: 8 },
  2.5: { c: '#d9312b', h: 32, w: 6 },
  1.25: { c: '#b9b9b4', h: 26, w: 5 },
};
/** One sleeve of the bar, from the collar outwards. Plates to put on get an orange mark below. */
function sleeve(plates) {
  let x = 30;
  const parts = plates.map(({ kg, add }) => {
    const p = PLATES[kg];
    const r = `<rect x="${x}" y="${36 - p.h / 2}" width="${p.w}" height="${p.h}" fill="${p.c}" stroke="var(--ink)" stroke-width="1"/>${
      add ? `<rect x="${x - 1}" y="72" width="${p.w + 2}" height="4" fill="var(--accent)"/>` : ''
    }`;
    x += p.w + 3;
    return r;
  });
  return `<svg class="sleeve" width="176" height="98" viewBox="0 0 140 78" aria-hidden="true"><rect x="0" y="33" width="140" height="6" fill="none" stroke="var(--ink)" stroke-width="1.2"/><rect x="22" y="25" width="5" height="22" fill="var(--ink)"/>${parts.join('')}</svg>`;
}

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

const week = (filled, of = 4) => `<span class="week">WEEK ${Array.from({ length: of }, (_, i) => `<i class="${i < filled ? 'f' : ''}"></i>`).join('')}<b>${filled}/${of}</b></span>`;
const phase = (filled) => `<div class="phase"><span>CUT · WEEK <b>03/08</b></span>${week(filled)}</div>`;

const sec = (n, label, right, body, cls = '') =>
  `<section class="sec ${cls}"><div class="label">${n ? `<span class="n">${n}</span>` : ''}<span class="t">${label}</span>${right ? `<span class="r">${right}</span>` : ''}</div>${body}</section>`;

/** Something finished, shrunk to one line. */
const done = (label, value) => `<div class="done"><span class="ck">✓</span><span class="t">${label}</span><span class="v">${value}</span></div>`;

const btn = (text, kind = '', cls = '') => `<button class="btn ${kind} ${cls}">${text}</button>`;
const answer = () => `<div class="row">${btn('Ate it', 'primary', 'grow')}${btn('Change')}${btn('Skipped', 'ghost')}</div>`;

const stepper = (value, unit) =>
  `<div class="step"><button>${icon('minus', 22, 1.8)}</button><div class="num"><b>${value}</b><span>${unit}</span></div><button>${icon('plus', 22, 1.8)}</button></div>`;
const bigStep = (value, unit, cls = '') =>
  `<div class="big ${cls}"><button>${icon('minus', 28, 1.8)}</button><div><b>${value}</b><span>${unit}</span></div><button>${icon('plus', 28, 1.8)}</button></div>`;

const TOOLS = `<div class="tools"><span>Pain</span><span>Swap</span><span>Skip</span><span>Note</span><span>+ Set</span></div>`;
const workoutTop = (title, segs, where) =>
  `<header class="wtop"><span class="back">${icon('chevron-left', 24, 1.6)}</span><span class="meta strong">${title}</span>${btn('Finish here', '', 'small')}</header>
  <div class="segs">${segs.map((p) => `<i>${p ? `<em style="width:${p}%"></em>` : ''}</i>`).join('')}</div>
  <div class="meta">${where}</div>`;

// ---- The screens ----
const S = {};

S.morning = () =>
  phone({
    time: '07:42',
    tab: 'today',
    body: `${head('WED 16 DEC', 'Today')}${phase(2)}
  ${sec('01', 'Weigh-in', 'trend 82.7', `${stepper('82.4', 'KG')}${btn('Save', 'primary', 'w')}<p class="fine">Filled in with yesterday’s. Inside this week’s band.</p>`)}
  ${sec('02', 'Breakfast · usual', '09:00', `<p class="text">Skyr, oats, blueberries, coffee with milk</p><p class="data">520 KCAL <i>/</i> 38 G PROTEIN</p>${answer()}`)}
  ${sec('03', 'Training', '18:30', `<p class="text"><b>Upper A</b>, full session, about 55 min.</p>`, 'last')}`,
  });

S.evening = () =>
  phone({
    time: '20:15',
    tab: 'today',
    body: `${head('WED 16 DEC', 'Today')}${phase(3)}
  <div class="donelist">${done('Weigh-in', '82.4 KG')}${done('Breakfast, lunch, snack', '1,580 KCAL · 117 G')}${done('Upper A · full', 'BENCH 75×5 ↑2.5')}</div>
  ${sec('01', 'Dinner', 'planned 12:20', `<p class="text">Korean beef and rice, 40% of the pot</p><p class="data">740 KCAL <i>/</i> 48 G PROTEIN</p>${answer()}`)}
  ${sec('', 'With dinner', '', `<p class="text">About 2,320 kcal and 165 g protein: right where today should be.</p>`, 'last')}`,
  });

S.rest = () =>
  phone({
    time: '12:40',
    tab: 'today',
    body: `${head('THU 17 DEC', 'Today')}${phase(3)}
  <div class="donelist">${done('Weigh-in', '82.3 KG')}${done('Usual breakfast', '520 KCAL · 38 G')}</div>
  ${sec('01', 'Lunch', '13:00', `<p class="text">Around 650 kcal and 40 g protein.</p>${btn(`${icon('scan-barcode', 20, 1.8)} Scan a pack`, 'primary', 'w bigb')}<div class="row">${btn('My meals', '', 'grow')}${btn('Rough guess', '', 'grow')}</div>`)}
  ${sec('02', 'Rest day', '', `<p class="text">Next: <b>Lower A</b>, probably tomorrow.</p>${btn('Train today anyway', 'ghost', 'left')}`, 'last')}`,
  });

S.set = () =>
  phone({
    time: '18:41',
    body: `${workoutTop('UPPER A · FULL', [30, 0, 0, 0, 0], 'EXERCISE 1/5 · ABOUT 46 MIN LEFT')}
  <h1 class="ex">Bench press</h1>
  <p class="kv"><span>WHY</span>Last time 6 reps with 2 in reserve, the top of the range. So +2.5 kg.</p>
  <p class="kv"><span>SET-UP</span>Pins at hole 7 · bench at the tape · index finger on the ring</p>
  <p class="kv dim"><span>WARM-UP</span>✓ 20×10 · 30×5 · 45×3 · 60×2</p>
  <section class="set">
    <div class="label"><span class="n">1/3</span><span class="t">Heavy set</span><span class="r">last 72.5×6</span></div>
    ${bigStep('75', 'KG WITH BAR')}
    ${bigStep('5', 'REPS · AIM 4–6', 'reps')}
    <div class="plates">${sleeve([{ kg: 20 }, { kg: 5, add: 1 }, { kg: 2.5, add: 1 }])}<div><b>ADD 5 + 2.5</b><span>EACH SIDE</span></div></div>
  </section>
  <p class="kv"><span>NEXT</span>2 lighter sets · 67.5 kg × 6–8</p>
  ${TOOLS}
  <button class="done-btn">Done as planned<small>75 KG × 5</small></button>`,
  });

S.restTimer = () =>
  phone({
    time: '18:44',
    body: `${workoutTop('UPPER A · FULL', [45, 0, 0, 0, 0], 'EXERCISE 1/5 · ABOUT 44 MIN LEFT')}
  <section class="timer">
    <div class="label"><span class="t">Rest</span><span class="r">of 3:00</span></div>
    <b>2:14</b>
    <div class="track"><i style="width:26%"></i></div>
    <div class="row">${btn('+30 s', '', 'grow bigb nocase')}${btn('Skip rest', '', 'grow bigb')}</div>
  </section>
  ${sec('', 'How many more could you have done?', '', `<p class="fine">Heavy set: 75 kg × 5</p><div class="chips">${['0', '1', '2', '3', '4', '5+'].map((x) => `<span class="${x === '2' ? 'on' : ''}">${x}</span>`).join('')}</div>`)}
  ${sec('', 'Next', 'lighter 1/2', `<p class="text">67.5 kg × 6–8</p><div class="plates">${sleeve([{ kg: 20 }, { kg: 2.5 }, { kg: 1.25, add: 1 }])}<div><b>OFF 5 · ON 1.25</b><span>EACH SIDE</span></div></div>`, 'last')}
  <p class="fine center">Screen off is fine: the phone buzzes and chimes when it’s time.</p>`,
  });

S.superset = () =>
  phone({
    time: '19:02',
    body: `${workoutTop('UPPER A · FULL', [100, 100, 60, 0, 0], 'SUPERSET A · ROUND 2/3 · ABOUT 27 MIN LEFT')}
  <h1 class="ex">Superset A</h1>
  <p class="kv"><span>PAIR</span>Pull-up bar and bench stay where they are. Rest after the pair: 90 s.</p>
  <section class="set">
    <div class="label"><span class="n">A1</span><span class="t">Pull-up · <i class="band sm" style="background:#2b9a52"></i> green band</span><span class="r">now</span></div>
    ${bigStep('8', 'REPS · AIM 6–10', 'reps')}
    <p class="prev">ROUND 1: 8 REPS, 3 IN RESERVE</p>
  </section>
  <section class="sec">
    <div class="label"><span class="n">A2</span><span class="t">Seated dumbbell press</span><span class="r">next</span></div>
    <p class="text"><b class="mono">16 kg</b> in each hand × <b class="mono">12</b></p>
    <p class="fine">Round 1: 16 kg × 12</p>
  </section>
  ${TOOLS}
  <button class="done-btn">Done as planned<small>8 REPS, THEN A2</small></button>`,
  });

const meal = (name, time, items, state = '') => `<div class="meal ${state}">
  <div class="mh"><span class="t">${name}</span><span class="r">${time}</span></div>
  ${items.map(([n, k, p, est]) => `<div class="it"><span>${est ? '<i class="est">~</i>' : ''}${n}</span><span class="v">${k} · ${p}</span></div>`).join('')}
</div>`;

S.eat = () =>
  phone({
    time: '15:10',
    tab: 'eat',
    body: `<header class="top"><span class="day">${icon('chevron-left', 20, 1.6)}<span class="meta">WED 16 DEC</span>${icon('chevron-right', 20, 1.6)}</span><span class="gear">${icon('settings', 23, 1.5)}</span></header><h1>Eat</h1>
  ${sec('01', 'Next: snack', '16:30', `<p class="fine">Target around 270 kcal and 20 g protein.</p><p class="text">Usual snack: Skyr with honey</p><p class="data">250 KCAL <i>/</i> 22 G PROTEIN</p>${answer()}`)}
  <section class="sec totals">
    <div class="tl"><span class="label">Calories</span><span><b>1,330</b> kcal of about 2,250</span></div><div class="track"><i style="width:59%"></i></div>
    <div class="tl"><span class="label">Protein</span><span><b>95</b> g of at least 165 g</span></div><div class="track"><i style="width:58%"></i></div>
  </section>
  <div class="meals">
    <div class="mcols"><span>Meals</span><span>kcal · protein g</span></div>
    ${meal('Breakfast', '09:05 ✓', [['Usual breakfast', 520, 38]])}
    ${meal('Lunch', '13:10 ✓', [['Chicken and rice bowl, whole pack', 610, 42], ['Protein drink, half', 120, 15], ['Apple', 80, 0, true]])}
    ${meal('Dinner', 'planned 19:30', [['Korean beef and rice, 40% of the pot', 740, 48]], 'planned')}
    ${meal('Between meals', 'snacks, drinks', [])}
  </div>
  <button class="fab" aria-label="Add">${icon('plus', 30, 2)}</button>`,
  });

S.welcome = () =>
  phone({
    time: '07:30',
    body: `<div class="welcome">
    <svg width="84" height="84" viewBox="0 0 108 108" aria-hidden="true"><circle cx="54" cy="54" r="54" fill="var(--accent)"/><g fill="#121212"><rect x="18" y="52" width="72" height="5"/><rect x="28" y="33" width="9" height="43"/><rect x="40" y="39" width="6" height="31"/><rect x="62" y="39" width="6" height="31"/><rect x="71" y="33" width="9" height="43"/></g></svg>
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
  `<div class="ptile"><i style="background:${PLATES[kg].c}"></i><b>${kg}</b><span class="mini"><em>${icon('minus', 18, 1.8)}</em><u>${n}</u><em>${icon('plus', 18, 1.8)}</em></span></div>`;

S.gym = () =>
  phone({
    time: '07:31',
    cls: 'tight',
    body: `<header class="wtop"><span class="back">${icon('chevron-left', 24, 1.6)}</span><span class="meta strong">QUICK START · 2/4</span></header>
  <div class="segs">${[100, 100, 0, 0].map((p) => `<i>${p ? `<em style="width:${p}%"></em>` : ''}</i>`).join('')}</div>
  <h1>Your gym</h1>
  <p class="fine">Set up for a common home gym. Change only what’s different.</p>
  <div class="q"><span class="label t">Cage, safety bars</span>${seg(['Yes', 'No'], 'Yes')}</div>
  <div class="q"><span class="label t">Pull-up bar</span>${seg(['Yes', 'No'], 'Yes')}</div>
  <div class="q col"><span class="label t">Bench</span>${seg(['None', 'Flat', 'Adjustable'], 'Adjustable')}</div>
  <div class="q"><span class="label t">Barbell</span><span class="kv2"><b>20 kg</b>${icon('pencil', 16, 1.6)}</span></div>
  <div class="q col"><span class="label t">Plates · kg · pairs</span><div class="pgrid">${plateTile(20, 2)}${plateTile(15, 0)}${plateTile(10, 2)}${plateTile(5, 2)}${plateTile(2.5, 2)}${plateTile(1.25, 2)}</div></div>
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
body{margin:0;background:#e4e4df;color:#121212;font-family:'Plex Sans',system-ui,sans-serif}
.page{max-width:1000px;margin:0 auto;padding:40px 24px 80px}
.page>header h1{font:600 44px/1 'Plex Sans';letter-spacing:-.035em;margin:0 0 14px}
.page>header p{font-size:16px;line-height:1.55;color:#3d3d39;max-width:740px;margin:6px 0}
.legend{display:flex;gap:14px;flex-wrap:wrap;margin:18px 0 0}
.sw{display:flex;align-items:center;gap:8px;font:500 12px 'Plex Mono';letter-spacing:.06em;text-transform:uppercase;color:#3d3d39}
.sw i{width:26px;height:26px;border:1px solid #0003}
h2.group{font:600 30px 'Plex Sans';letter-spacing:-.02em;margin:56px 0 4px;border-top:2px solid #121212;padding-top:14px}
p.groupnote{color:#3d3d39;margin:0 0 16px;font-size:15px}
.pair{margin:24px 0 40px}
.phones{display:flex;gap:28px;flex-wrap:wrap}
figcaption{max-width:860px;margin-top:14px;font-size:15px;line-height:1.55;color:#2b2b28}
figcaption h3{font:600 12.5px 'Plex Mono';letter-spacing:.1em;text-transform:uppercase;margin:0 0 6px}
figcaption ul{margin:6px 0 0;padding-left:20px}

/* ---- The phone ---- */
.phone{--bg:#f4f4f1;--fill:#e8e8e3;--rule:#d3d3cc;--ink:#121212;--soft:#5c5c57;--accent:#ff5b1f;--on:#121212;
  width:412px;height:915px;border-radius:36px;overflow:hidden;position:relative;background:var(--bg);color:var(--ink);
  box-shadow:0 0 0 10px #161616,0 18px 40px #0003;margin:10px;flex:none;font-size:15px}
.phone.dark{--bg:#0e0e0d;--fill:#1b1b1a;--rule:#2e2e2c;--ink:#ecece8;--soft:#a6a69f;--accent:#ff6a2e;--on:#0e0e0d}
.status{height:34px;display:flex;justify-content:space-between;align-items:center;padding:6px 26px 0;font:600 14px system-ui,sans-serif}
.sicons{display:flex;gap:6px;align-items:center}
.screen{position:absolute;top:34px;left:0;right:0;bottom:86px;padding:6px 18px 0;overflow:hidden;display:flex;flex-direction:column}
.screen.notabs{bottom:20px}
.gesture{position:absolute;bottom:0;left:0;right:0;height:20px;display:flex;justify-content:center;align-items:center}
.gesture i{width:108px;height:4px;border-radius:2px;background:var(--ink);opacity:.35}
.tabs{position:absolute;bottom:20px;left:0;right:0;height:66px;display:flex;border-top:2px solid var(--ink);background:var(--bg)}
.tabs span{flex:1;display:flex;align-items:center;justify-content:center;font:600 12.5px 'Plex Mono';letter-spacing:.1em;text-transform:uppercase;color:var(--soft);position:relative}
.tabs span.on{color:var(--ink)}.tabs span.on::before{content:'';position:absolute;top:-2px;left:18%;right:18%;height:5px;background:var(--accent)}
h1,h3,p{margin:0}
h1{font:600 44px/1 'Plex Sans';letter-spacing:-.035em;padding-bottom:14px;border-bottom:2px solid var(--ink)}
h1.ex{font-size:36px;padding:2px 0 10px;border-bottom:0}
.mono{font-family:'Plex Mono';font-weight:600}
.meta{font:500 12.5px 'Plex Mono';letter-spacing:.08em;color:var(--soft);text-transform:uppercase}
.meta.strong{color:var(--ink);font-weight:600;flex:1;padding-left:2px}
.top{display:flex;justify-content:space-between;align-items:center;min-height:48px}
.gear{width:44px;height:44px;display:flex;align-items:center;justify-content:flex-end}
.day{display:flex;align-items:center;gap:10px;margin-left:-4px}.day svg{color:var(--ink)}
.label{display:flex;align-items:baseline;gap:12px;font:600 12.5px 'Plex Mono';letter-spacing:.1em;text-transform:uppercase}
.label .n{color:var(--accent)}.label .t{flex:1;min-width:0}.label .r{color:var(--soft);font-weight:500}
.phase{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--rule);padding:10px 0;font:500 12.5px 'Plex Mono';letter-spacing:.06em}
.phase b{font-weight:600}
.week{display:flex;align-items:center;gap:5px}.week i{width:11px;height:11px;border:1.5px solid var(--ink)}.week i.f{background:var(--ink)}.week b{margin-left:4px}
.sec{border-bottom:1px solid var(--rule);padding:15px 0 17px;display:flex;flex-direction:column;gap:12px}
.sec.last{border:0}
.donelist{display:flex;flex-direction:column}
.done{display:flex;align-items:baseline;gap:10px;padding:10px 0;border-bottom:1px solid var(--rule);font:500 12.5px 'Plex Mono';letter-spacing:.06em;text-transform:uppercase}
.done .ck{font-weight:600}.done .t{flex:1}.done .v{color:var(--soft)}
.step{display:flex;align-items:center;justify-content:space-between}
.step button,.big button{width:56px;height:56px;border:1.5px solid var(--ink);background:none;color:var(--ink);display:flex;align-items:center;justify-content:center;padding:0}
.num{display:flex;align-items:baseline;gap:8px}.num b{font:500 66px/1 'Plex Mono';letter-spacing:-.04em}.num span{font:500 14px 'Plex Mono';color:var(--soft)}
.btn{font:600 13.5px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;min-height:52px;border:1.5px solid var(--ink);background:none;color:var(--ink);padding:0 16px;display:inline-flex;align-items:center;justify-content:center;gap:8px}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--on)}
.btn.ghost{border-color:transparent;text-decoration:underline;text-underline-offset:4px}
.btn.small{min-height:40px;font-size:12px;padding:0 10px}
.btn.bigb{min-height:60px;font-size:15px}
.btn.left{justify-content:flex-start;padding:0;min-height:44px}
.btn.nocase{text-transform:none}
.btn.w{width:100%}
.row{display:flex;gap:8px}.grow{flex:1}
.text{font:400 18px/1.35 'Plex Sans';letter-spacing:-.005em}.text b{font-weight:600}
.data{font:500 14px 'Plex Mono';letter-spacing:.04em}.data i{font-style:normal;color:var(--soft);margin:0 6px}
.fine{font:400 14.5px/1.45 'Plex Sans';color:var(--soft)}
.center{text-align:center}
/* workout */
.wtop{display:flex;align-items:center;margin:2px -4px 8px;min-height:44px}
.back{width:38px;height:44px;display:flex;align-items:center}
.segs{display:flex;gap:4px;margin-bottom:6px}.segs i{flex:1;height:6px;background:var(--fill);position:relative}.segs em{position:absolute;inset:0 auto 0 0;background:var(--accent)}
.kv{display:flex;gap:10px;font:400 14.5px/1.4 'Plex Sans';padding:7px 0;border-top:1px solid var(--rule)}
.kv span{flex:none;width:70px;font:600 11.5px/1.9 'Plex Mono';letter-spacing:.08em;color:var(--soft)}
.kv.dim{color:var(--soft);font-family:'Plex Mono';font-size:13.5px}
.set{border-top:2px solid var(--ink);border-bottom:2px solid var(--ink);padding:12px 0 10px;margin:4px 0 2px;display:flex;flex-direction:column;gap:6px}
.big{display:flex;align-items:center;justify-content:space-between}
.big button{width:64px;height:64px}
.big>div{display:flex;flex-direction:column;align-items:center}
.big b{font:500 104px/.95 'Plex Mono';letter-spacing:-.06em}
.big.reps b{font-size:76px}
.big span{font:600 12px 'Plex Mono';letter-spacing:.1em;color:var(--soft)}
.prev{text-align:center;font:600 12px 'Plex Mono';letter-spacing:.08em;color:var(--soft)}
.plates{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--rule);padding-top:4px}
.sec .plates{border-top:0;padding-top:0}
.plates div{display:flex;flex-direction:column;align-items:flex-end}
.plates b{font:600 19px 'Plex Mono';letter-spacing:.02em}.plates span{font:600 11.5px 'Plex Mono';letter-spacing:.1em;color:var(--soft)}
.tools{display:flex;border:1.5px solid var(--ink);margin-top:auto}
.tools span{flex:1;height:56px;display:flex;align-items:center;justify-content:center;font:600 12px 'Plex Mono';letter-spacing:.08em;text-transform:uppercase;border-left:1.5px solid var(--ink)}
.tools span:first-child{border:0}
.done-btn{margin:8px 0 6px;min-height:76px;border:0;background:var(--accent);color:var(--on);font:600 22px 'Plex Sans';letter-spacing:-.01em;display:flex;flex-direction:column;align-items:center;justify-content:center}
.done-btn small{font:600 12.5px 'Plex Mono';letter-spacing:.1em;margin-top:2px}
.timer{border-bottom:2px solid var(--ink);padding:10px 0 16px;display:flex;flex-direction:column;gap:10px}
.timer>b{font:500 112px/1 'Plex Mono';letter-spacing:-.06em;text-align:center}
.track{height:6px;background:var(--fill)}.track i{display:block;height:100%;background:var(--accent)}
.chips{display:flex;gap:6px}
.chips span{flex:1;height:56px;border:1.5px solid var(--ink);display:flex;align-items:center;justify-content:center;font:500 22px 'Plex Mono'}
.chips span.on{background:var(--accent);border-color:var(--accent);color:var(--on)}
/* eat */
.totals{gap:6px}
.tl{display:flex;justify-content:space-between;align-items:baseline;font:400 14.5px 'Plex Sans';color:var(--soft)}.tl b{font:600 15px 'Plex Mono';color:var(--ink)}
.tl .label{color:var(--ink)}
.meals{display:flex;flex-direction:column}
.mcols{display:flex;justify-content:space-between;font:500 11.5px 'Plex Mono';letter-spacing:.1em;text-transform:uppercase;color:var(--soft);padding:12px 0 4px;border-bottom:2px solid var(--ink)}
.meal{border-bottom:1px solid var(--rule);padding:9px 0}
.mh{display:flex;justify-content:space-between;font:600 12.5px 'Plex Mono';letter-spacing:.1em;text-transform:uppercase}.mh .r{color:var(--soft);font-weight:500}
.it{display:flex;justify-content:space-between;gap:10px;font:400 14.5px/1.35 'Plex Sans';margin-top:4px}.it .v{font:500 13.5px 'Plex Mono';white-space:nowrap}
.meal.planned .it{color:var(--soft)}
.est{font-style:normal;font-family:'Plex Mono';font-weight:600;margin-right:4px}
.fab{position:absolute;right:18px;bottom:14px;width:64px;height:64px;border:0;background:var(--accent);color:var(--on);display:flex;align-items:center;justify-content:center}
/* quick start */
.welcome{flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px}
.word{font-size:96px;letter-spacing:-.05em;padding-bottom:16px;margin-top:10px}
.bottom{margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-bottom:12px}
.tight h1{font-size:40px;padding:8px 0 10px;border:0}
.tight .fine{margin-bottom:8px}
.q{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--rule);padding:8px 0}
.q.col{flex-direction:column;align-items:stretch}
.seg{display:flex;border:1.5px solid var(--ink)}
.seg span{flex:1;min-width:58px;min-height:44px;padding:0 12px;display:flex;align-items:center;justify-content:center;font:600 12.5px 'Plex Mono';letter-spacing:.06em;text-transform:uppercase;border-left:1.5px solid var(--ink)}
.seg span:first-child{border-left:0}
.seg span.on{background:var(--ink);color:var(--bg)}
.kv2{display:flex;align-items:center;gap:6px;font:400 15px 'Plex Sans'}.kv2 b{font:600 15px 'Plex Mono'}
.band{width:10px;height:18px;border:1px solid var(--ink);display:inline-block}.band.sm{width:9px;height:13px;vertical-align:-1px}
.pgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.ptile{display:flex;align-items:center;gap:8px;border:1px solid var(--rule);padding:3px 3px 3px 8px}
.ptile>i{width:9px;height:30px;border:1px solid var(--ink)}
.ptile b{font:600 16px 'Plex Mono';flex:1}
.mini{display:flex;align-items:center;gap:4px}.mini em{width:40px;height:40px;background:var(--fill);display:flex;align-items:center;justify-content:center}.mini u{text-decoration:none;font:600 16px 'Plex Mono';min-width:16px;text-align:center}
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rack · mock-ups</title><style>${CSS}</style></head>
<body><div class="page">
<header>
  <h1>Rack · mock-ups</h1>
  <p>The “Logbook” look. Made-up data, at Pixel 9 size (412 × 915), each screen in light and dark. They show the look and how the main screens behave; details will move while each stage is built. The app itself already uses this look.</p>
  <p>A printed training log: black on off-white, ruled lines instead of cards, numbers in IBM Plex Mono, text in IBM Plex Sans, square corners. One loud colour, signal orange, always as a fill with black text on it. Plates appear in their own colours, like the plates in your gym. A word or a mark always says what a colour says.</p>
  <div class="legend">
    <span class="sw"><i style="background:#f4f4f1"></i>Paper</span><span class="sw"><i style="background:#121212"></i>Ink</span><span class="sw"><i style="background:#ff5b1f"></i>Signal orange</span><span class="sw"><i style="background:#0e0e0d"></i>Night</span>
    ${Object.entries(PLATES).sort((a, b) => b[0] - a[0]).map(([kg, p]) => `<span class="sw"><i style="background:${p.c}"></i>${kg} kg</span>`).join('')}
  </div>
</header>

<h2 class="group">Today</h2>
<p class="groupnote">One obvious next thing, never more than 3 open sections. The phase and the week’s sessions are always at the top.</p>
${pair('morning', 'Morning', `<ul><li>Weigh-in first, filled in with yesterday’s number: nudge it by 0.1 and Save. <b>1–3 taps</b> (budget 3) if within 0.2 kg of yesterday; otherwise tap the number and type it.</li><li>Usual breakfast ready to confirm: <b>1 tap</b> on Ate it. Skipped is real information, so it has its own button.</li><li>What today is (training or rest), in one line.</li></ul>`)}
${pair('evening', 'Evening', `<ul><li>What’s done shrinks to one ruled line each, with the session’s result.</li><li>Dinner was planned at noon, so confirming it is <b>1 tap</b>.</li><li>What’s left, in one sentence. No percentages, no colours for over or under.</li></ul>`)}
${pair('rest', 'Rest day, at lunchtime', `<ul><li>Lunch with its target and the scan button on top. A pack you had before: <b>tap, scan, then 1 tap</b> on the amount it remembers (budget 3 plus the scan).</li><li>“Rest day. Next: Lower A, probably tomorrow.” The queue never makes a session overdue.</li></ul>`)}

<h2 class="group">The workout screen</h2>
<p class="groupnote">One exercise at a time, numbers you can read from the floor, the main button always at the bottom, buttons of 56 dp and more.</p>
${pair('set', 'A set', `<ul><li><b>1 tap</b> on Done as planned logs the set and starts the rest timer.</li><li>− and + only step to weights your plates can make; holding them goes faster, tapping the number lets you type.</li><li>Above: why today’s weight is what it is, your set-up note and the warm-up. Below: the bar in your plates’ colours, with the ones to put on marked in orange, after the last warm-up at 60 kg.</li><li>Finish here is always there and never asks “are you sure?”.</li></ul>`)}
${pair('restTimer', 'Resting', `<ul><li>The question after the heavy set, as 6 big buttons. It’s only asked after the heavy set, calibration sets and an exercise’s last set.</li><li>The timer keeps going with the screen off, with +30 s and Skip in the notification too.</li><li>The next set and its plate change are already on screen: from 75 to 67.5 kg the 5 comes off and a 1.25 goes on.</li></ul>`)}
${pair('superset', 'A superset', `<ul><li>Switches between the two exercises by itself and rests after the pair.</li><li>Paired so nothing needs setting up twice: pull-up bar and bench stay put.</li><li>The assisted pull-up gets harder with a lighter band once all rounds reach the top of the range.</li></ul>`)}

<h2 class="group">Eat</h2>
<p class="groupnote">Built around your meal times: the next meal first, then the day so far, then the day by meal.</p>
${pair('eat', 'Eat, mid-afternoon', `<ul><li>The next meal with its usual version ready to confirm: <b>1 tap</b>.</li><li>Totals as plain numbers with a neutral bar: calories are a band (about 2,250), protein a minimum (at least 165 g).</li><li>Planned meals are greyed until you confirm them; a “~” marks an estimate.</li><li>The orange + picks the meal from the time of day and never asks first. A saved meal: <b>+, My meals, the meal = 3 taps</b>.</li></ul>`)}

<h2 class="group">Quick start</h2>
<p class="groupnote">Four short screens, one question each, back always works. First workout within 3 minutes.</p>
${pair('welcome', 'First screen', `<ul><li>Start fresh, or restore a backup (for a new phone).</li></ul>`)}
${pair('gym', 'Step 2 of 4: your gym', `<ul><li>Already set for a 20 kg bar and common plates, so you only correct what’s different. Plates are counted in pairs.</li><li>Each plate starts in the usual competition colour; tap the colour to match yours. That’s what the plate drawing on the workout screen uses.</li><li>“Finish the details later” is always there. A second profile (“Travel: bands only”) can be added any time.</li></ul>`)}
</div></body></html>`;

writeFileSync(new URL('docs/mockups.html', root), html);
console.log(`docs/mockups.html written (${Math.round(html.length / 1024)} KB)`);
