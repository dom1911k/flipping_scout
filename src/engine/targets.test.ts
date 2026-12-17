import { describe, expect, it } from 'vitest';
import type { Anchor, Entry } from './food';
import { dayPicture, dayTargets, restingNeed, snackTime, tooLittle, weekAverage, type Body, type DayIntake } from './targets';
import { DEFAULT_ANCHORS } from './tuning';

const me: Body = { kg: 80, heightCm: 180, age: 36, sex: 'male', activity: 'some' };
const anchors: Anchor[] = DEFAULT_ANCHORS.map((a) => ({ ...a }));
const entry = (meal: string, kcal: number, protein = 0, more: Partial<Entry> = {}): Entry => ({ id: `${meal}${kcal}`, day: '2026-12-17', meal, at: 0, kind: 'food', kcal, protein, ...more });

describe('starting estimate (§6.5)', () => {
  it('Mifflin-St Jeor', () => {
    // 10 × 80 + 6.25 × 180 − 5 × 36 + 5 = 1750
    expect(restingNeed(me)).toBe(1750);
    expect(restingNeed({ ...me, sex: 'female' })).toBe(1584);
  });

  it('maintenance: resting need × activity, rounded to 10, as a ±5 % band', () => {
    const t = dayTargets(me, 'maintain');
    expect(t.burn).toBe(2710); // 1750 × 1.55 = 2712.5
    expect(t.kcal).toBe(2710);
    expect(t.low).toBe(2580);
    expect(t.high).toBe(2850);
    expect(t.kcal % 10).toBe(0);
  });

  it('protein 1.8 g per kg, 2.0 in a Cut, adjustable 1.6–2.2, on the lower of trend and goal weight', () => {
    expect(dayTargets(me, 'maintain').protein).toBe(144);
    expect(dayTargets(me, 'cut').protein).toBe(160);
    expect(dayTargets(me, 'maintain', { proteinPerKg: 2.2 }).protein).toBe(176);
    expect(dayTargets(me, 'maintain', { proteinPerKg: 3 }).protein).toBe(176);
    expect(dayTargets(me, 'maintain', { proteinPerKg: 1 }).protein).toBe(128);
    expect(dayTargets(me, 'cut', { goalKg: 75 }).protein).toBe(150);
    expect(dayTargets(me, 'cut', { goalKg: 90 }).protein).toBe(160);
  });

  it('fat at least 0.7 g per kg, carbs fill the rest', () => {
    const t = dayTargets(me, 'maintain');
    expect(t.fat).toBe(56);
    expect(t.carbs).toBe(Math.round((2710 - 144 * 4 - 56 * 9) / 4));
  });

  it('a Cut aims at −0.5 % of bodyweight a week', () => {
    const t = dayTargets(me, 'cut');
    // 80 × 0.005 × 7700 / 7 = 440 kcal a day under
    expect(t.kcal).toBe(2270);
    expect(t.floorLimited).toBe(false);
  });

  it('never below resting need, or more than 20 % under maintenance: the Cut just takes longer', () => {
    // Little activity, light: the deficit would cross the floor.
    const small: Body = { kg: 60, heightCm: 165, age: 30, sex: 'female', activity: 'low' };
    const t = dayTargets(small, 'cut');
    expect(t.kcal).toBeGreaterThanOrEqual(t.floor);
    expect(t.kcal).toBeGreaterThanOrEqual(t.resting);
    expect(t.kcal).toBeGreaterThanOrEqual(Math.round(t.burn * 0.8 / 10) * 10 - 10);
    for (const kg of [50, 70, 90, 120, 160]) {
      for (const activity of ['low', 'some', 'active', 'very'] as const) {
        const c = dayTargets({ ...me, kg, activity }, 'cut');
        expect(c.kcal).toBeGreaterThanOrEqual(c.floor - 5);
      }
    }
  });
});

describe('meals and the rest of the day (§6.1)', () => {
  const t = dayTargets(me, 'maintain'); // 2710 kcal, 144 g

  it('splits the day by the meal shares', () => {
    const p = dayPicture(t, anchors, [], '08:00');
    expect(p.ahead.map((a) => [a.anchor.id, a.kcal])).toEqual([
      ['breakfast', 680],
      ['lunch', 810],
      ['snack', 410],
      ['dinner', 810],
    ]);
    expect(p.ahead[1].protein).toBe(43);
  });

  it('shares that don’t add up to 100 % are scaled', () => {
    const odd = anchors.map((a) => ({ ...a, share: a.share * 2 }));
    expect(dayPicture(t, odd, [], '08:00').ahead[0].kcal).toBe(680);
  });

  it('ate little earlier: the rest is spread over the remaining meals', () => {
    const p = dayPicture(t, anchors, [entry('breakfast', 300, 10)], '12:30');
    const lunch = p.ahead.find((a) => a.anchor.id === 'lunch')!;
    expect(lunch.kcal).toBeGreaterThan(810);
    expect(lunch.bigger).toBe(true);
    expect(p.comesInLow).toBe(false);
  });

  it('up to 1.5× a normal meal; beyond that: "Today will come in a bit low"', () => {
    const p = dayPicture(t, anchors, [entry('breakfast', 0), entry('lunch', 0), entry('snack', 0)], '19:00');
    expect(p.ahead.map((a) => a.anchor.id)).toEqual(['dinner']);
    expect(p.ahead[0].kcal).toBe(1220); // 810 × 1.5, not 2710
    expect(p.comesInLow).toBe(true);
  });

  it('protein is a minimum: it never shrinks because I ate more', () => {
    const p = dayPicture(t, anchors, [entry('breakfast', 1500, 90)], '12:30');
    expect(p.ahead.find((a) => a.anchor.id === 'lunch')!.protein).toBe(43);
  });

  it('over the band: "Around 200 over today", rounded to 10', () => {
    const p = dayPicture(t, anchors, [entry('breakfast', 900), entry('lunch', 1000), entry('dinner', 1012)], '21:00');
    expect(p.over).toBe(200);
    expect(p.onTarget).toBe(false);
  });

  it('inside the band is on target', () => {
    const p = dayPicture(t, anchors, [entry('breakfast', 700), entry('lunch', 800), entry('snack', 400), entry('dinner', 750)], '21:00');
    expect(p.onTarget).toBe(true);
    expect(p.over).toBeUndefined();
  });

  it('planned meals show how the day adds up, but aren’t eaten yet', () => {
    const p = dayPicture(t, anchors, [entry('breakfast', 700, 40), entry('dinner', 900, 50, { planned: true })], '12:30');
    expect(p.eaten.kcal).toBe(700);
    expect(p.planned.kcal).toBe(900);
    expect(p.left.kcal).toBe(1110);
    expect(p.ahead.map((a) => a.anchor.id)).toEqual(['lunch', 'snack']);
  });
});

describe('eating too little (§6.5)', () => {
  const day = (d: string, kcal: number, complete = true, target = 2700, resting = 1750): DayIntake => ({ day: `2026-12-${d}`, kcal, complete, target, resting });

  it('3 complete days in a row, each more than 15 % under', () => {
    const r = tooLittle([day('14', 2200), day('15', 2150), day('16', 2250)], '2026-12-17');
    expect(r).toEqual({ under: 500, days: 3 });
  });

  it('two days are not enough', () => {
    expect(tooLittle([day('15', 2000), day('16', 2000)], '2026-12-17')).toBeUndefined();
  });

  it('a day only 10 % under breaks the run', () => {
    expect(tooLittle([day('14', 2000), day('15', 2450), day('16', 2000)], '2026-12-17')).toBeUndefined();
  });

  it('a partial or untracked day breaks it too: only complete days count', () => {
    expect(tooLittle([day('14', 2000), day('15', 1500, false), day('16', 2000)], '2026-12-17')).toBeUndefined();
    expect(tooLittle([day('13', 2000), day('14', 2000), day('16', 2000)], '2026-12-17')).toBeUndefined();
  });

  it('under resting need counts, even when the target is low', () => {
    expect(tooLittle([day('14', 1700, true, 1900), day('15', 1700, true, 1900), day('16', 1700, true, 1900)], '2026-12-17')).toBeDefined();
  });

  it('eating exactly on a Cut target sitting on the floor never triggers it', () => {
    expect(tooLittle([day('14', 2170, true, 2170, 1750), day('15', 2170, true, 2170, 1750), day('16', 2170, true, 2170, 1750)], '2026-12-17')).toBeUndefined();
  });

  it('if yesterday isn’t filed yet, the three days before still count', () => {
    expect(tooLittle([day('13', 2000), day('14', 2000), day('15', 2000), day('16', 900, false)], '2026-12-17')).toBeDefined();
  });

  it('old runs don’t come back', () => {
    expect(tooLittle([day('01', 2000), day('02', 2000), day('03', 2000)], '2026-12-17')).toBeUndefined();
  });

  it('days without a target (before targets existed) never count', () => {
    expect(tooLittle([{ day: '2026-12-14', kcal: 1000, complete: true }, day('15', 2000), day('16', 2000)], '2026-12-17')).toBeUndefined();
  });

  it('the snack goes into the longest gap between meals', () => {
    expect(snackTime(anchors)).toBe('11:00');
    expect(snackTime(anchors.filter((a) => a.id !== 'snack'))).toBe('16:30');
  });
});

describe('weekAverage', () => {
  const d = (day: string, complete: boolean, kcal: number, protein: number, target?: number) => ({ day, complete, kcal, protein, target, proteinTarget: target ? 150 : undefined });
  it('counts complete days only', () => {
    const w = weekAverage([d('2026-12-14', true, 2400, 140, 2700), d('2026-12-15', false, 900, 40, 2700), d('2026-12-16', true, 2601, 151, 2700)]);
    expect(w).toEqual({ kcal: 2500, protein: 146, n: 2, target: 2700, proteinTarget: 150 });
  });
  it('says nothing without a complete day', () => {
    expect(weekAverage([d('2026-12-15', false, 900, 40)])).toBeUndefined();
    expect(weekAverage([])).toBeUndefined();
  });
  it('works without targets', () => {
    expect(weekAverage([d('2026-12-14', true, 2000, 100)])?.target).toBeUndefined();
  });
});
