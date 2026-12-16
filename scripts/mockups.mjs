// Builds docs/mockups.html: the Stage 0 mock-ups as one self-contained file (fonts and icons
// inside, no internet needed). Made-up data only. Run: npm run mockups
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const font = (p) => readFileSync(new URL(`node_modules/${p}`, root)).toString('base64');
const JAKARTA = font('@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2');
const FRAUNCES = font('@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2');

// ---- Icons (the same lucide icons the app uses) ----
const iconCache = {};
async function loadIcons(names) {
  for (const n of names) iconCache[n] = (await import(new URL(`node_modules/lucide-react/dist/esm/icons/${n}.mjs`, root))).__iconData.node;
}
const icon = (name, size = 22, sw = 2) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconCache[name]
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`;
await loadIcons(['sun', 'dumbbell', 'utensils', 'chart-line', 'settings', 'check', 'chevron-left', 'chevron-right', 'plus', 'minus', 'scan-barcode', 'pin', 'repeat', 'notebook-pen', 'x', 'hand', 'list-plus', 'info', 'arrow-up', 'pencil', 'bed', 'skip-forward']);

// ---- Building blocks ----
const status = (time) => `<div class="status"><span>${time}</span><span class="sicons">
  <svg width="16" height="12" viewBox="0 0 16 12"><path d="M1 11h2V8H1zM5 11h2V6H5zM9 11h2V3H9zM13 11h2V0h-2z" fill="currentColor"/></svg>
  <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 0.8 4.3a10.2 10.2 0 0 1 14.4 0z" fill="currentColor"/></svg>
  <svg width="22" height="12" viewBox="0 0 22 12"><rect x="0.5" y="0.5" width="18" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="2" y="2" width="12" height="8" rx="1.5" fill="currentColor"/><rect x="19.5" y="4" width="2" height="4" rx="1" fill="currentColor"/></svg>
</span></div>`;

const TABS = [
  ['today', 'Today', 'sun'],
  ['train', 'Train', 'dumbbell'],
  ['eat', 'Eat', 'utensils'],
  ['progress', 'Progress', 'chart-line'],
];
const tabbar = (active) =>
  `<nav class="tabs">${TABS.map(([id, label, ic]) => `<div class="tab ${id === active ? 'on' : ''}"><span class="pill">${icon(ic, 22, id === active ? 2.2 : 1.8)}</span>${label}</div>`).join('')}</nav>`;

/** The phase line and the week's dots: always at the top of Today. */
const phaseRow = (filled, of = 4) =>
  `<div class="phase"><span><b>Cut</b> · week 3 of 8</span><span class="dots" aria-label="${filled} of ${of} sessions this week">${Array.from({ length: of }, (_, i) => `<i class="${i < filled ? 'f' : ''}"></i>`).join('')}<small>${filled} of ${of}</small></span></div>`;

const todayHead = (date, filled) => `<header class="hdr"><div><h1>Today</h1><div class="date">${date}</div></div><span class="gear">${icon('settings', 23)}</span></header>${phaseRow(filled)}`;

const doneLine = (text, sub = '') => `<div class="doneline">${icon('check', 18, 2.4)}<span>${text}</span>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;

const stepper = (value, unit, big = false) =>
  `<div class="stepper ${big ? 'big' : ''}"><button aria-label="less">${icon('minus', big ? 30 : 22, 2.4)}</button><div class="val"><b>${value}</b><span>${unit}</span></div><button aria-label="more">${icon('plus', big ? 30 : 22, 2.4)}</button></div>`;

function phone({ time, tab, body, cls = '' }) {
  return `<div class="phone ${cls}">${status(time)}<div class="screen ${tab ? '' : 'notabs'}">${body}</div>${tab ? tabbar(tab) : ''}<div class="gesture"><i></i></div></div>`;
}

const TOOLS = `<div class="tools">${[['hand', 'Pain'], ['repeat', 'Swap'], ['skip-forward', 'Skip'], ['notebook-pen', 'Note'], ['list-plus', 'Add set']].map(([i, l]) => `<span>${icon(i, 20)}${l}</span>`).join('')}</div>`;

// ---- The screens ----
const S = {};

S.morning = () =>
  phone({
    time: '07:42',
    tab: 'today',
    body: `${todayHead('Wednesday 16 December', 2)}
  <section class="card">
    <div class="ctitle">${icon('sun', 20)}<span>Morning weigh-in</span></div>
    ${stepper('82.4', 'kg')}
    <button class="btn primary w">Save</button>
    <p class="fine">Filled in with yesterday’s. Trend 82.7 kg, inside the band for this week.</p>
  </section>
  <section class="card">
    <div class="ctitle">${icon('utensils', 20)}<span>Usual breakfast</span></div>
    <p class="meal">Skyr, oats, blueberries, coffee with milk</p>
    <p class="nums"><b>520</b> kcal · <b>38 g</b> protein</p>
    <div class="row"><button class="btn primary grow">Ate it</button><button class="btn outline">Change</button><button class="btn quiet">Skipped</button></div>
  </section>
  <section class="card slim">
    <div class="ctitle">${icon('dumbbell', 20)}<span>Upper A, planned for 18:30</span></div>
    <p class="fine">Full, about 55 min. Bench is the main lift today.</p>
  </section>`,
  });

S.evening = () =>
  phone({
    time: '20:15',
    tab: 'today',
    body: `${todayHead('Wednesday 16 December', 3)}
  <div class="donelist">
    ${doneLine('Weigh-in', '82.4 kg')}
    ${doneLine('Breakfast, lunch and snack', '1,580 kcal · 117 g')}
    ${doneLine('Upper A · Full', `bench 75 × 5 ${icon('arrow-up', 14, 2.6)} 2.5 kg`)}
  </div>
  <section class="card">
    <div class="ctitle">${icon('utensils', 20)}<span>Dinner</span><span class="tag">planned at 12:20</span></div>
    <p class="meal">Korean beef and rice, 40% of the pot</p>
    <p class="nums"><b>740</b> kcal · <b>48 g</b> protein</p>
    <div class="row"><button class="btn primary grow">Ate it</button><button class="btn outline">Change</button><button class="btn quiet">Skipped</button></div>
  </section>
  <p class="sentence">With dinner you’re at about 2,320 kcal and 165 g protein: right where today should be.</p>`,
  });

S.rest = () =>
  phone({
    time: '12:40',
    tab: 'today',
    body: `${todayHead('Thursday 17 December', 3)}
  <div class="donelist">
    ${doneLine('Weigh-in', '82.3 kg')}
    ${doneLine('Usual breakfast', '520 kcal · 38 g')}
  </div>
  <section class="card">
    <div class="ctitle">${icon('utensils', 20)}<span>Lunch at 13:00</span></div>
    <p class="nums">Around <b>650</b> kcal · <b>40 g</b> protein</p>
    <button class="btn primary w big">${icon('scan-barcode', 22)} Scan a pack</button>
    <div class="row"><button class="btn outline grow">My meals</button><button class="btn outline grow">Rough guess</button></div>
  </section>
  <section class="card slim">
    <div class="ctitle">${icon('bed', 20)}<span>Rest day</span></div>
    <p class="body">Next: <b>Lower A</b>, probably tomorrow.</p>
    <button class="btn quiet left">Train today anyway</button>
  </section>`,
  });

const workoutTop = (where, pct, left) => `<header class="wtop"><span class="iconbtn">${icon('chevron-left', 26)}</span><div class="wtitle"><b>Upper A</b> · Full</div><button class="btn quiet sm">Finish here</button></header>
  <div class="prog"><i style="width:${pct}%"></i></div><p class="progtext">${where} · about ${left} min left</p>`;

S.set = () =>
  phone({
    time: '18:41',
    body: `${workoutTop('Bench press · exercise 1 of 5', 14, 46)}
  <div class="why">${icon('info', 17)}<span>Last time 6 reps with 2 in reserve, the top of the range, so +2.5 kg.</span></div>
  <h2 class="ex">Bench press</h2>
  <p class="note">${icon('pin', 15)} Pins at hole 7 · bench at the tape mark · index finger on the ring</p>
  ${doneLine('Warm-up', '20 × 10 · 30 × 5 · 45 × 3 · 60 × 2')}
  <section class="setcard">
    <div class="setlabel"><b>Heavy set</b><span>set 1 of 3</span></div>
    ${stepper('75', 'kg with bar', true)}
    ${stepper('5', 'reps · aim 4–6', true)}
    <p class="last">Last time: 72.5 kg × 6, 2 in reserve</p>
    <div class="plates"><b>Add 5 + 2.5 on each side</b><span>Then each side: 20 · 5 · 2.5</span></div>
  </section>
  <div class="next">Then 2 lighter sets: 67.5 kg × 6–8</div>
  ${TOOLS}
  <button class="btn primary done">Done as planned<small>75 kg × 5</small></button>`,
  });

const ring = (frac) => {
  const r = 92;
  const c = 2 * Math.PI * r;
  return `<svg class="ring" width="216" height="216" viewBox="0 0 216 216"><circle cx="108" cy="108" r="${r}" class="track"/><circle cx="108" cy="108" r="${r}" class="arc" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - frac)}" transform="rotate(-90 108 108)"/></svg>`;
};

S.restTimer = () =>
  phone({
    time: '18:44',
    body: `${workoutTop('Bench press · exercise 1 of 5', 20, 44)}
  <div class="timer">${ring(0.74)}<div class="tval"><b>2:14</b><span>rest</span></div></div>
  <div class="row center"><button class="btn outline big grow">+30 s</button><button class="btn outline big grow">Skip rest</button></div>
  <section class="card ask">
    <p class="q">How many more could you have done?</p>
    <p class="fine">Heavy set: 75 kg × 5</p>
    <div class="chips">${['0', '1', '2', '3', '4', '5+'].map((x) => `<span class="${x === '2' ? 'on' : ''}">${x}</span>`).join('')}</div>
  </section>
  <section class="card slim">
    <p class="body"><b>Next:</b> lighter set 1 of 2 · 67.5 kg × 6–8</p>
    <div class="plates"><b>Each side: take off the 5, put on 1.25</b><span>Then each side: 20 · 2.5 · 1.25</span></div>
  </section>
  <p class="fine center">Screen off is fine: the phone buzzes and chimes when it’s time.</p>`,
  });

S.superset = () =>
  phone({
    time: '19:02',
    body: `${workoutTop('Superset A · round 2 of 3', 52, 27)}
  <p class="pairnote">${icon('info', 16)} Pull-up bar and upright bench stay where they are. Rest after the pair: 90 s.</p>
  <section class="setcard active">
    <div class="setlabel"><b>A1 · Pull-up with the green band</b><span>now</span></div>
    ${stepper('8', 'reps · aim 6–10', true)}
    <p class="last">Round 1: 8 reps, 3 in reserve</p>
  </section>
  <section class="setcard quietcard">
    <div class="setlabel"><b>A2 · Seated dumbbell press</b><span>next</span></div>
    <p class="big2"><b>16 kg</b> in each hand × <b>12</b></p>
    <p class="last">Round 1: 16 kg × 12</p>
  </section>
  ${TOOLS}
  <button class="btn primary done">Done as planned<small>8 reps, then A2</small></button>`,
  });

const mealRow = (name, time, items, state = 'done') => `<section class="meal-r ${state}">
  <div class="mhead"><b>${name}</b><span>${time}</span>${state === 'done' ? `<span class="ok">${icon('check', 16, 2.6)}</span>` : ''}</div>
  ${items.map(([n, k, p, est]) => `<div class="item"><span>${est ? '<i class="est">~</i>' : ''}${n}</span><span class="kc">${k} kcal · ${p} g</span></div>`).join('')}
</section>`;

S.eat = () =>
  phone({
    time: '15:10',
    tab: 'eat',
    body: `<header class="hdr"><div><h1>Eat</h1><div class="date">Cut · week 3 of 8</div></div><span class="gear">${icon('settings', 23)}</span></header>
  <div class="dayrow"><span class="iconbtn">${icon('chevron-left', 22)}</span><b>Wednesday 16 December</b><span class="iconbtn">${icon('chevron-right', 22)}</span></div>
  <section class="card next-meal">
    <div class="ctitle">${icon('utensils', 20)}<span>Next: snack at 16:30</span></div>
    <p class="fine">Around 270 kcal, 20 g protein</p>
    <p class="meal">Usual snack: Skyr with honey · 250 kcal · 22 g</p>
    <div class="row"><button class="btn primary grow">Ate it</button><button class="btn outline">Change</button><button class="btn quiet">Skipped</button></div>
  </section>
  <section class="totals">
    <div class="tl"><span>Calories</span><span><b>1,330</b> of about 2,250</span></div><div class="bar"><i style="width:59%"></i></div>
    <div class="tl"><span>Protein</span><span><b>95 g</b> of at least 165 g</span></div><div class="bar"><i style="width:58%"></i></div>
    <p class="fine">Left today: about 920 kcal and 70 g protein, over snack and dinner.</p>
  </section>
  ${mealRow('Breakfast', '09:05', [['Usual breakfast', 520, 38]])}
  ${mealRow('Lunch', '13:10', [['Chicken and rice bowl, whole pack', 610, 42], ['Protein drink, half', 120, 15], ['Apple', 80, 0, true]])}
  ${mealRow('Dinner', 'planned 19:30', [['Korean beef and rice, 40% of the pot', 740, 48]], 'planned')}
  <section class="meal-r empty"><div class="mhead"><b>Between meals</b><span>snacks, drinks, alcohol</span></div></section>
  <button class="fab" aria-label="Add">${icon('plus', 30, 2.4)}</button>`,
  });

S.welcome = () =>
  phone({
    time: '07:30',
    body: `<div class="welcome">
    <svg class="logo" width="96" height="96" viewBox="21 21 66 66" aria-hidden="true"><g fill="currentColor"><rect x="23" y="52" width="62" height="4" rx="1.5"/><rect x="31" y="36" width="8" height="36" rx="2"/><rect x="40" y="41" width="6" height="26" rx="2"/><rect x="47.5" y="49" width="2" height="10"/><rect x="58.5" y="49" width="2" height="10"/><rect x="62" y="41" width="6" height="26" rx="2"/><rect x="69" y="36" width="8" height="36" rx="2"/></g></svg>
    <h1 class="word">Rack</h1>
    <p class="tag">Training, food and weight, steered by the phase you’re in. Everything stays on this phone.</p>
  </div>
  <div class="bottom">
    <p class="fine center">About 3 minutes to your first workout.</p>
    <button class="btn primary w big">Start fresh</button>
    <button class="btn outline w big">Restore from a backup</button>
  </div>`,
  });

const seg = (opts, on) => `<div class="seg">${opts.map((o) => `<span class="${o === on ? 'on' : ''}">${o}</span>`).join('')}</div>`;
const plate = (kg, n) => `<div class="plate"><b>${kg}</b><span class="mini"><i>${icon('minus', 18, 2.4)}</i><em>${n}</em><i>${icon('plus', 18, 2.4)}</i></span></div>`;

S.gym = () =>
  phone({
    time: '07:31',
    cls: 'tight',
    body: `<header class="qs"><span class="iconbtn">${icon('chevron-left', 26)}</span><span class="steps"><i class="f"></i><i class="f"></i><i></i><i></i><small>2 of 4</small></span></header>
  <h1 class="qtitle">Your gym</h1>
  <p class="fine">Set up for a common home gym. Change only what’s different.</p>
  <div class="qrow"><span>Squat cage with safety bars</span>${seg(['Yes', 'No'], 'Yes')}</div>
  <div class="qrow"><span>Pull-up bar</span>${seg(['Yes', 'No'], 'Yes')}</div>
  <div class="qrow col"><span>Bench</span>${seg(['None', 'Flat', 'Adjustable'], 'Adjustable')}</div>
  <div class="qrow"><span>Barbell</span><span class="kv"><b>20 kg</b>${icon('pencil', 16)}</span></div>
  <div class="qrow col"><span>Plates in kg, counted in pairs</span><div class="plates-grid">${plate('20', 2)}${plate('15', 0)}${plate('10', 2)}${plate('5', 2)}${plate('2.5', 2)}${plate('1.25', 2)}</div></div>
  <div class="qrow"><span>Dumbbells</span><span class="kv">Adjustable, 2.5–24 kg ${icon('pencil', 16)}</span></div>
  <div class="qrow"><span>Bands</span><span class="kv">Green, red, black ${icon('pencil', 16)}</span></div>
  <div class="bottom">
    <button class="btn primary w big">Next</button>
    <button class="btn quiet w">Finish the details later</button>
  </div>`,
  });

// ---- Page ----
const pair = (key, title, caption) => `<figure class="pair">
  <div class="phones">${S[key]()}${S[key]().replace('class="phone ', 'class="phone dark ')}</div>
  <figcaption><h3>${title}</h3>${caption}</figcaption>
</figure>`;

const CSS = `
@font-face{font-family:Jakarta;src:url(data:font/woff2;base64,${JAKARTA}) format('woff2');font-weight:200 800}
@font-face{font-family:Fraunces;src:url(data:font/woff2;base64,${FRAUNCES}) format('woff2');font-weight:100 900}
*{box-sizing:border-box}
body{margin:0;background:#e9e3d8;color:#211f1b;font-family:Jakarta,system-ui,sans-serif;font-weight:450}
.page{max-width:1000px;margin:0 auto;padding:40px 24px 80px}
.page>header h1{font-family:Fraunces,Georgia,serif;font-weight:560;font-size:40px;margin:0 0 8px;letter-spacing:-.01em}
.page>header p{font-size:16px;line-height:1.55;color:#57514a;max-width:720px;margin:6px 0}
h2.group{font-family:Fraunces,Georgia,serif;font-weight:560;font-size:28px;margin:56px 0 4px}
p.groupnote{color:#57514a;margin:0 0 16px;font-size:15px}
.pair{margin:24px 0 40px}
.phones{display:flex;gap:28px;flex-wrap:wrap}
figcaption{max-width:860px;margin-top:14px;font-size:15px;line-height:1.55;color:#3d3832}
figcaption h3{font-family:Fraunces,Georgia,serif;font-weight:560;font-size:20px;margin:0 0 4px;color:#211f1b}
figcaption ul{margin:6px 0 0;padding-left:20px}
.legend{display:flex;gap:14px;flex-wrap:wrap;margin:18px 0 0}
.sw{display:flex;align-items:center;gap:8px;font-size:13px;color:#57514a}
.sw i{width:26px;height:26px;border-radius:8px;border:1px solid #0002}

/* ---- The phone ---- */
.phone{--bg:#f3eee5;--card:#fbf8f2;--line:#e1d8c8;--ink:#211f1b;--soft:#57514a;--faint:#7f786c;--accent:#1f5c55;--accent-soft:#dce8e3;--on:#fbf8f2;--warn:#8f5a0a;--warn-soft:#f3e4c8;
  width:412px;height:915px;border-radius:36px;overflow:hidden;position:relative;background:var(--bg);color:var(--ink);
  box-shadow:0 0 0 10px #1c1a17,0 18px 40px #0003;margin:10px;flex:none;font-size:15px}
.phone.dark{--bg:#181614;--card:#221f1b;--line:#36312a;--ink:#f1eadd;--soft:#cbc2b2;--faint:#9a917f;--accent:#7fc4b6;--accent-soft:#203632;--on:#10201d;--warn:#e2b25a;--warn-soft:#3a2f1c}
.status{height:34px;display:flex;justify-content:space-between;align-items:center;padding:6px 26px 0;font-size:14px;font-weight:600}
.sicons{display:flex;gap:6px;align-items:center}
.screen{position:absolute;top:34px;left:0;right:0;bottom:84px;padding:6px 16px 0;overflow:hidden;display:flex;flex-direction:column;gap:12px}
.screen.notabs{bottom:20px}
.tight .screen{gap:9px}
.gesture{position:absolute;bottom:0;left:0;right:0;height:20px;display:flex;justify-content:center;align-items:center}
.gesture i{width:108px;height:4px;border-radius:2px;background:var(--ink);opacity:.35}
.tabs{position:absolute;bottom:20px;left:0;right:0;height:64px;display:flex;border-top:1px solid var(--line);background:var(--card)}
.tab{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:12px;font-weight:650;color:var(--faint)}
.tab .pill{width:56px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center}
.tab.on{color:var(--accent)}.tab.on .pill{background:var(--accent-soft)}
h1,h2,h3{font-family:Fraunces,Georgia,serif;font-weight:560;letter-spacing:-.01em;margin:0}
.hdr{display:flex;justify-content:space-between;align-items:flex-start;padding-top:6px}
.hdr h1{font-size:30px;line-height:1.1}
.date{font-size:14.5px;color:var(--soft);margin-top:4px}
.gear,.iconbtn{width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:var(--soft);margin:-4px -8px 0 0}
.iconbtn{margin:0}
.phase{display:flex;justify-content:space-between;align-items:center;font-size:14px;color:var(--soft);padding:2px 2px 0}
.phase b{color:var(--ink)}
.dots{display:flex;gap:6px;align-items:center}
.dots i{width:12px;height:12px;border-radius:50%;border:2px solid var(--accent)}
.dots i.f{background:var(--accent)}
.dots small{font-size:13px;margin-left:4px}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.card.slim{gap:4px}
.ctitle{display:flex;align-items:center;gap:8px;color:var(--accent);font-weight:700;font-size:15px}
.ctitle span{color:var(--ink)}
.tag{margin-left:auto;font-size:12px;font-weight:600;color:var(--soft)!important;background:var(--bg);padding:3px 8px;border-radius:10px}
.meal{margin:0;font-size:16px;line-height:1.4}
.nums{margin:0;font-size:15px;color:var(--soft)}.nums b{color:var(--ink);font-size:17px}
.fine{margin:0;font-size:13.5px;line-height:1.45;color:var(--soft)}
.body{margin:0;font-size:16px}
.center{text-align:center;justify-content:center}
.sentence{margin:2px 4px;font-size:16px;line-height:1.5}
.row{display:flex;gap:8px}
.grow{flex:1}
.btn{border:0;font:inherit;font-weight:650;font-size:15px;min-height:48px;border-radius:13px;padding:0 16px;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:none;color:var(--accent)}
.btn.primary{background:var(--accent);color:var(--on)}
.btn.outline{border:1.5px solid color-mix(in srgb,var(--accent) 45%,transparent)}
.btn.quiet{color:var(--accent)}
.btn.sm{min-height:40px;padding:0 10px;font-size:14px}
.btn.left{justify-content:flex-start;padding:0;min-height:40px}
.btn.big{min-height:56px;font-size:17px}
.btn.w{width:100%}
.stepper{display:flex;align-items:center;gap:10px;justify-content:space-between}
.stepper button{width:52px;height:52px;border-radius:14px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);display:flex;align-items:center;justify-content:center}
.stepper .val{text-align:center;display:flex;flex-direction:column}
.stepper .val b{font-size:34px;font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.02em;line-height:1.05}
.stepper .val span{font-size:13px;color:var(--soft)}
.stepper.big button{width:68px;height:68px;border-radius:18px}
.stepper.big .val b{font-size:58px}
.stepper.big .val span{font-size:14px}
.doneline{display:flex;align-items:center;gap:8px;font-size:14.5px;padding:9px 12px;border-radius:12px;background:color-mix(in srgb,var(--card) 60%,transparent);border:1px solid var(--line);color:var(--ink)}
.doneline svg{color:var(--accent);flex:none}
.doneline .sub{margin-left:auto;color:var(--soft);font-size:13.5px;display:flex;align-items:center;gap:3px;white-space:nowrap}
.donelist{display:flex;flex-direction:column;gap:6px}
/* workout */
.wtop{display:flex;align-items:center;gap:4px;margin:0 -6px}
.wtitle{flex:1;font-size:16px}.wtitle b{font-weight:750}
.prog{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin-top:-4px}
.prog i{display:block;height:100%;background:var(--accent)}
.progtext{margin:-6px 0 0;font-size:13.5px;color:var(--soft)}
.why{display:flex;gap:8px;align-items:flex-start;font-size:14px;line-height:1.4;background:var(--accent-soft);color:var(--ink);padding:9px 12px;border-radius:12px}
.why svg{color:var(--accent);flex:none;margin-top:1px}
.ex{font-size:32px;line-height:1.05;margin-top:2px}
.note{display:flex;gap:6px;align-items:center;margin:-6px 0 0;font-size:13.5px;color:var(--soft)}
.note svg{flex:none}
.setcard{background:var(--card);border:1.5px solid var(--line);border-radius:20px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.setcard.active{border-color:var(--accent)}
.setcard.quietcard{opacity:.85}
.setlabel{display:flex;justify-content:space-between;font-size:15px}.setlabel span{color:var(--soft);font-size:14px}
.last{margin:0;text-align:center;font-size:13.5px;color:var(--soft)}
.plates{display:flex;flex-direction:column;align-items:center;gap:1px;background:var(--bg);border-radius:12px;padding:7px}
.plates b{font-size:15px}.plates span{font-size:12.5px;color:var(--soft)}
.next{font-size:14px;color:var(--soft);padding:0 4px}
.tools{display:flex;justify-content:space-between;margin-top:auto}
.tools span{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:12.5px;font-weight:600;color:var(--soft);flex:1;min-height:56px;justify-content:center}
.btn.done{min-height:72px;border-radius:20px;font-size:19px;flex-direction:column;gap:0;margin-bottom:4px}
.btn.done small{font-size:14px;font-weight:550;opacity:.85}
.timer{position:relative;display:flex;justify-content:center;margin:6px 0 -2px}
.ring .track{fill:none;stroke:var(--line);stroke-width:12}
.ring .arc{fill:none;stroke:var(--accent);stroke-width:12;stroke-linecap:round}
.tval{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.tval b{font-size:64px;font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.03em;line-height:1}
.tval span{color:var(--soft);font-size:14px}
.ask .q{margin:0;font-weight:700;font-size:16.5px}
.chips{display:flex;gap:6px}
.chips span{flex:1;height:56px;border-radius:14px;border:1.5px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;background:var(--bg)}
.chips span.on{background:var(--accent);border-color:var(--accent);color:var(--on)}
.pairnote{display:flex;gap:6px;margin:-2px 0 0;font-size:13.5px;line-height:1.4;color:var(--soft)}.pairnote svg{flex:none;margin-top:2px}
.big2{margin:2px 0;text-align:center;font-size:17px;color:var(--soft)}.big2 b{font-size:30px;color:var(--ink);font-weight:750}
/* eat */
.dayrow{display:flex;align-items:center;justify-content:space-between;margin:-6px -8px -4px;font-size:15.5px}
.totals{display:flex;flex-direction:column;gap:5px;padding:2px 2px 0}
.tl{display:flex;justify-content:space-between;font-size:14px;color:var(--soft)}.tl b{color:var(--ink);font-size:15.5px}
.bar{height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin-bottom:4px}.bar i{display:block;height:100%;background:var(--accent)}
.next-meal{border-color:color-mix(in srgb,var(--accent) 50%,var(--line))}
.meal-r{border:1px solid var(--line);border-radius:16px;padding:9px 14px;background:var(--card)}
.meal-r.planned{border-style:dashed;background:transparent}
.meal-r.empty{background:transparent;border-style:dashed}
.mhead{display:flex;align-items:center;gap:8px;font-size:15px}.mhead span{color:var(--soft);font-size:13.5px}
.mhead .ok{margin-left:auto;color:var(--accent);display:flex}
.item{display:flex;justify-content:space-between;gap:8px;font-size:14px;margin-top:3px}.item .kc{color:var(--soft);white-space:nowrap;font-variant-numeric:tabular-nums}
.est{font-style:normal;font-weight:700;color:var(--soft);margin-right:3px}
.fab{position:absolute;right:16px;bottom:12px;width:64px;height:64px;border-radius:20px;border:0;background:var(--accent);color:var(--on);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px #0003}
/* quick start */
.welcome{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;padding:0 18px}
.logo{color:var(--accent)}
.word{font-size:58px;line-height:1}
.welcome .tag{font-size:16.5px;line-height:1.5;color:var(--soft);margin:4px 0 0}
.bottom{margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-bottom:12px}
.qs{display:flex;align-items:center;justify-content:space-between;margin:0 -6px}
.steps{display:flex;gap:6px;align-items:center;margin-right:6px}.steps i{width:28px;height:6px;border-radius:3px;background:var(--line)}.steps i.f{background:var(--accent)}.steps small{font-size:13px;color:var(--soft);margin-left:4px}
.qtitle{font-size:32px;margin-top:-4px}
.qrow{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:15.5px;border-bottom:1px solid var(--line);padding-bottom:8px}
.qrow.col{flex-direction:column;align-items:stretch}
.seg{display:flex;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:3px}
.seg span{flex:1;min-width:56px;min-height:42px;padding:0 10px;display:flex;align-items:center;justify-content:center;border-radius:9px;font-size:14.5px;font-weight:600;color:var(--soft)}
.seg span.on{background:var(--accent);color:var(--on)}
.kv{display:flex;align-items:center;gap:6px;color:var(--soft)}.kv b{color:var(--ink)}
.plates-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.plate{border:1px solid var(--line);background:var(--card);border-radius:12px;padding:4px 4px 4px 12px;display:flex;align-items:center;justify-content:space-between}
.plate b{font-size:16px}
.mini{display:flex;align-items:center;gap:6px}.mini i{width:40px;height:40px;border-radius:10px;background:var(--bg);display:flex;align-items:center;justify-content:center}.mini em{font-style:normal;font-weight:700;min-width:16px;text-align:center;font-size:16px}
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rack · Stage 0 mock-ups</title><style>${CSS}</style></head>
<body><div class="page">
<header>
  <h1>Rack · mock-ups</h1>
  <p>Stage 0. Made-up data, at Pixel 9 size (412 × 915), each screen in light and dark. They show the look and how the main screens behave; the details will move while each stage is built. The phone tests screen and the empty tabs in the app itself already use this look.</p>
  <p>Paper background, ink text and one deep teal accent. Headings in Fraunces, everything else in Plus Jakarta Sans. No red anywhere for food or weight; a filled dot, a tick or a word always says what a colour says.</p>
  <div class="legend">
    <span class="sw"><i style="background:#f3eee5"></i>Paper</span><span class="sw"><i style="background:#fbf8f2"></i>Card</span><span class="sw"><i style="background:#211f1b"></i>Ink</span><span class="sw"><i style="background:#1f5c55"></i>Teal</span><span class="sw"><i style="background:#dce8e3"></i>Teal, soft</span><span class="sw"><i style="background:#181614"></i>Dark paper</span><span class="sw"><i style="background:#7fc4b6"></i>Teal at night</span>
  </div>
</header>

<h2 class="group">Today</h2>
<p class="groupnote">One obvious next thing, never more than 3 open cards. The phase line and the week’s dots are always at the top.</p>
${pair('morning', 'Morning', `<ul><li>Weigh-in first, filled in with yesterday’s number: nudge it by 0.1 and Save. <b>2 taps</b> (budget 3).</li><li>Usual breakfast ready to confirm: <b>1 tap</b> on Ate it. Skipped is real information, so it has its own button.</li><li>What today is (training or rest), in one quiet line.</li></ul>`)}
${pair('evening', 'Evening', `<ul><li>What’s done shrinks to one line each, with the session’s result.</li><li>Dinner was planned at noon, so confirming it is <b>1 tap</b>.</li><li>What’s left, in one sentence. No percentages, no colours for over or under.</li></ul>`)}
${pair('rest', 'Rest day, at lunchtime', `<ul><li>Lunch with its target and the scan button on top. A pack you had before: <b>scan, then 2 taps</b> (budget 3 plus the scan).</li><li>“Rest day. Next: Lower A, probably tomorrow.” The queue never makes a session overdue.</li></ul>`)}

<h2 class="group">The workout screen</h2>
<p class="groupnote">One exercise at a time, numbers you can read from the floor, the main button always at the bottom, buttons of 56 dp and more.</p>
${pair('set', 'A set', `<ul><li><b>1 tap</b> on Done as planned logs the set and starts the rest timer.</li><li>− and + only step to weights your plates can make; holding them goes faster, tapping the number lets you type.</li><li>Above: why today’s weight is what it is, and your set-up note. Below: last time, and what to change on the bar after the last warm-up (“Add 5 + 2.5 on each side”), not just the total.</li><li>Finish here is always there and never asks “are you sure?”.</li></ul>`)}
${pair('restTimer', 'Resting', `<ul><li>The question after the heavy set, as 6 big chips. It’s only asked after the heavy set, calibration sets and an exercise’s last set.</li><li>The timer keeps going with the screen off, with +30 s and Skip in the notification too.</li><li>The next set and its plate change are already on screen: going from 75 to 67.5 kg means taking the 5 off and putting a 1.25 on.</li></ul>`)}
${pair('superset', 'A superset', `<ul><li>Switches between the two exercises by itself and rests after the pair.</li><li>Paired so nothing needs setting up twice: pull-up bar and bench stay put.</li><li>The assisted pull-up gets harder with a lighter band once all rounds reach the top of the range.</li></ul>`)}

<h2 class="group">Eat</h2>
<p class="groupnote">Built around your meal times: the next meal first, then the day by meal.</p>
${pair('eat', 'Eat, mid-afternoon', `<ul><li>The next meal with its target and its usual version ready to confirm.</li><li>Totals as plain numbers with a neutral bar: calories are a band (about 2,250), protein a minimum (“at least 165 g”).</li><li>Planned meals have a dashed border until you confirm them; a “~” marks an estimate.</li><li>The big + picks the meal from the time of day and never asks first.</li></ul>`)}

<h2 class="group">Quick start</h2>
<p class="groupnote">Four short screens, one question each, back always works. First workout within 3 minutes.</p>
${pair('welcome', 'First screen', `<ul><li>Start fresh, or restore a backup (for a new phone).</li></ul>`)}
${pair('gym', 'Step 2 of 4: your gym', `<ul><li>Already set for a 20 kg bar and common plates, so you only correct what’s different. Plates are counted in pairs.</li><li>“Finish the details later” is always there. A second profile (“Travel: bands only”) can be added any time.</li></ul>`)}
</div></body></html>`;

writeFileSync(new URL('docs/mockups.html', root), html);
console.log(`docs/mockups.html written (${Math.round(html.length / 1024)} KB)`);
