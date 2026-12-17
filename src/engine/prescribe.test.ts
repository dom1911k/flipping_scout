import { describe, expect, it } from 'vitest';
import { presetGym } from './gym';
import { libraryExercise } from './library';
import { changeTo, type Sleeve } from './plates';
import { adjustAfterSet, afterCalibration, calibrationNext, oneSetFewer, prescribe, warmups, type PrescribeInput } from './prescribe';
import type { ExerciseHistory, LoggedSet, Role, TrainingPhase } from './types';

const gym = presetGym();
const ex = (id: string) => libraryExercise(id)!;
const MAINTAIN: TrainingPhase = { type: 'maintain' };
const RE = (week: number): TrainingPhase => ({ type: 'reentry', week, weeks: 3 });

const input = (o: Partial<PrescribeInput> & { exercise: PrescribeInput['exercise'] }): PrescribeInput => ({
  gym,
  role: 'heavy',
  phase: MAINTAIN,
  today: '2027-01-20',
  history: [],
  records: [],
  layoff: 'longer',
  ...o,
});

/** A past session: heavy set then lighter sets (Maintain), or straight work sets. */
const session = (
  day: string,
  o: { role?: Role; reps: [number, number]; base?: [number, number]; sets: [number | string, number, number?][]; kind?: 'heavy' | 'work'; lighterOff?: number; exerciseId?: string },
): ExerciseHistory => ({
  day,
  exerciseId: o.exerciseId ?? 'bench',
  role: o.role ?? 'heavy',
  reps: o.reps,
  base: o.base,
  lighterOff: o.lighterOff,
  sets: o.sets.map(([w, reps, reserve], i): LoggedSet => ({
    kind: o.kind === 'heavy' ? (i === 0 ? 'heavy' : 'lighter') : 'work',
    weight: typeof w === 'number' ? w : undefined,
    band: typeof w === 'string' ? w : undefined,
    reps,
    reserve,
  })),
});
const work = (p: ReturnType<typeof prescribe>) => p.sets.filter((s) => s.kind !== 'warmup');

describe('calibration (§5.3)', () => {
  it('no history and no record: sets of 8 from the empty bar', () => {
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(1) }));
    expect(p.mode).toBe('calibrate');
    expect(p.sets).toEqual([{ kind: 'calibration', weight: 12.5, reps: 8, ask: true, rest: 150 }]);
  });

  it('with an old record: starts well below the first guess, after the empty bar', () => {
    // Old best 80 × 5 → estimated max 93.3; 50 % after a long break = 46.7; 75 % of that = 35 → 35.
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(1), records: [{ exerciseId: 'bench', weight: 80, reps: 5, when: '2023', exact: true }] }));
    expect(p.sets[0]).toMatchObject({ kind: 'warmup', weight: 12.5 });
    expect(p.sets[1]).toMatchObject({ kind: 'calibration', weight: 35 });
  });

  it('5+ left: about 30 % heavier, at least one step; 4 or fewer: found', () => {
    const e = ex('bench');
    expect(calibrationNext(gym, e, [{ kind: 'calibration', weight: 12.5, reps: 8, reserve: 5 }])).toEqual({ next: 17.5 });
    const n = calibrationNext(gym, e, [{ kind: 'calibration', weight: 30, reps: 8, reserve: 5 }]);
    expect('next' in n && n.next).toBeGreaterThanOrEqual(37.5);
    expect('next' in n && n.next).toBeLessThanOrEqual(42.5);
    const done = calibrationNext(gym, e, [{ kind: 'calibration', weight: 40, reps: 8, reserve: 4 }]);
    expect(done).toMatchObject({ done: true, top: 40 });
    expect('done' in done && done.level).toBeCloseTo(40 * (1 + 12 / 30));
  });

  it('waits for the answer before choosing the next weight', () => {
    expect(calibrationNext(gym, ex('bench'), [{ kind: 'calibration', weight: 20, reps: 8 }])).toEqual({ needAnswer: true });
  });

  it('fewer than 8 reps: found, at that weight', () => {
    expect(calibrationNext(gym, ex('bench'), [{ kind: 'calibration', weight: 45, reps: 6, reserve: 1 }])).toMatchObject({ done: true, top: 45 });
  });

  it('stops after 7 sets at the latest', () => {
    const sets: LoggedSet[] = Array.from({ length: 7 }, (_, i) => ({ kind: 'calibration', weight: 12.5 + i * 2.5, reps: 8, reserve: 5 }));
    expect(calibrationNext(gym, ex('bench'), sets)).toMatchObject({ done: true });
  });

  it('Re-entry week 1: a last calibration set of 8 with 4 left counts as the first work set', () => {
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(1) }));
    const done: LoggedSet[] = [
      { kind: 'calibration', weight: 12.5, reps: 8, reserve: 5 },
      { kind: 'calibration', weight: 17.5, reps: 8, reserve: 5 },
      { kind: 'calibration', weight: 25, reps: 8, reserve: 4 },
    ];
    const a = afterCalibration(gym, ex('bench'), p, done);
    expect(a.sets).toHaveLength(1); // 2 sets in week 1, one already done
    expect(a.sets[0]).toMatchObject({ kind: 'work', weight: 25, reps: 8 });
    expect(a.reason).toMatch(/first work set/);
  });

  it('a calibration that went too far: the work sets come from the level, never above it', () => {
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(1) }));
    const a = afterCalibration(gym, ex('bench'), p, [
      { kind: 'calibration', weight: 30, reps: 8, reserve: 5 },
      { kind: 'calibration', weight: 40, reps: 8, reserve: 1 },
    ]);
    // Level 40 × (1 + 9/30) = 52; for 9 reps with 4 left: 52 / (1 + 13/30) = 36.3.
    expect(a.sets).toHaveLength(2);
    expect(a.sets[0].weight).toBeLessThanOrEqual(40);
    expect(Math.abs(a.sets[0].weight! - 36.3)).toBeLessThanOrEqual(2.5);
  });
});

describe('progression rules (§5.4)', () => {
  const M: [number, number] = [4, 6];

  it('rule 1: top of the range with the target reserve → the smallest step', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[52.5, 6, 2], [47.5, 8, 3], [47.5, 8, 2]] })] }));
    expect(work(p)[0]).toMatchObject({ kind: 'heavy', weight: 55, reps: 4 });
    expect(p.reason).toBe('All sets hit 6 reps with 2 left, so +2.5 kg.');
  });

  it('rule 1: a lower-body barbell lift may take two steps', () => {
    const p = prescribe(input({ exercise: ex('squat'), history: [session('2027-01-17', { exerciseId: 'squat', reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[60, 6, 3]] })] }));
    expect(work(p)[0].weight).toBe(65);
  });

  it('rule 2: inside the range → same weight, one more rep somewhere', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[52.5, 5, 2], [47.5, 7], [47.5, 6, 2]] })] }));
    expect(work(p)[0]).toMatchObject({ weight: 52.5, reps: 6 });
    expect(p.reason).toBe('Same weight as last time. Aim for one more rep.');
  });

  it('rule 3: below the range once → repeat; twice → about 10 % off', () => {
    const once = prescribe(input({ exercise: ex('bench'), history: [session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[55, 3, 0]] })] }));
    expect(work(once)[0].weight).toBe(55);
    const twice = prescribe(
      input({
        exercise: ex('bench'),
        history: [session('2027-01-13', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[55, 3, 0]] }), session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[55, 3, 0]] })],
      }),
    );
    expect(work(twice)[0].weight).toBeGreaterThanOrEqual(47.5);
    expect(work(twice)[0].weight).toBeLessThanOrEqual(52.5);
    expect(twice.reason).toMatch(/twice in a row/);
  });

  it('no weight goes up after a failed session', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[55, 3, 5]] })] }));
    expect(work(p)[0].weight).toBeLessThanOrEqual(55);
  });

  it('rule 4: 5+ left → a bigger jump, up to 10 %', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[50, 6, 5]] })] }));
    expect(work(p)[0].weight).toBe(55);
  });

  it('rule 5: the next dumbbell is a big jump → widen the reps first, then step up and go back', () => {
    const e = ex('db-curl');
    const h1 = session('2027-01-17', { exerciseId: 'db-curl', role: 'accessory', reps: [8, 15], sets: [[6, 15, 2], [6, 15, 2], [6, 15, 2]] });
    const p1 = prescribe(input({ exercise: e, role: 'accessory', history: [h1] }));
    expect(p1.reps).toEqual([8, 18]);
    expect(work(p1)[0].weight).toBe(6);
    const h2 = session('2027-01-20', { exerciseId: 'db-curl', role: 'accessory', reps: [8, 18], base: [8, 15], sets: [[6, 18, 2], [6, 18, 2], [6, 18, 2]] });
    const p2 = prescribe(input({ exercise: e, role: 'accessory', history: [h1, h2], today: '2027-01-23' }));
    expect(work(p2)[0].weight).toBe(8);
    expect(p2.reps).toEqual([8, 15]);
  });

  it('rule 6: during Re-entry, less than 2 left holds the weight, and the next set goes lighter', () => {
    const h = session('2027-01-17', { reps: [8, 10], sets: [[40, 10, 1], [40, 10, 1]] });
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(2), history: [{ ...h, base: [8, 10] }] }));
    expect(work(p)[0].weight).toBe(40);
    const adj = adjustAfterSet(gym, ex('bench'), p, RE(2), { kind: 'work', weight: 40, reps: 10, reserve: 1 });
    expect(adj?.weight).toBe(37.5);
  });

  it('rule 6: Re-entry still lets 5+ jump (the first guess may be too low)', () => {
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(2), history: [session('2027-01-17', { reps: [8, 10], sets: [[30, 10, 5], [30, 10, 5]] })] }));
    expect(work(p)[0].weight).toBe(32.5);
  });

  it('rule 8: bands go by reps, then the next band', () => {
    const e = ex('band-row');
    const top = prescribe(input({ exercise: e, role: 'accessory', history: [session('2027-01-17', { exerciseId: 'band-row', role: 'accessory', reps: [8, 15], sets: [['green', 15, 3], ['green', 15, 3], ['green', 15, 3]] })] }));
    expect(work(top)[0]).toMatchObject({ band: 'red', reps: 8 });
    const mid = prescribe(input({ exercise: e, role: 'accessory', history: [session('2027-01-17', { exerciseId: 'band-row', role: 'accessory', reps: [8, 15], sets: [['red', 12, 2], ['red', 11, 2], ['red', 10, 2]] })] }));
    expect(work(mid).map((s) => s.reps)).toEqual([13, 11, 10]);
    expect(work(mid)[0].band).toBe('red');
  });

  it('rule 8: assisted pull-ups progress to a lighter band', () => {
    const e = ex('assisted-pull-up');
    const first = prescribe(input({ exercise: e, role: 'accessory' }));
    expect(work(first)[0].band).toBe('black');
    const p = prescribe(input({ exercise: e, role: 'accessory', history: [session('2027-01-17', { exerciseId: 'assisted-pull-up', role: 'accessory', reps: [5, 10], sets: [['black', 10, 2], ['black', 10, 2], ['black', 10, 2]] })] }));
    expect(work(p)[0].band).toBe('red');
  });

  it('rule 9: only the heavy set decides; lighter sets follow at about −10 %, with fewer plate changes', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[52.5, 6, 1], [47.5, 4, 0], [47.5, 3, 0]] })] }));
    const w = work(p);
    expect(w[0]).toMatchObject({ kind: 'heavy', weight: 55 });
    expect(w[1].kind).toBe('lighter');
    // The heavy set's plates are chosen with the lighter sets in mind: 55 goes on as
    // 15 + 1.25 + 5 a side, so the lighter sets (about 49.5) are 50: off 5, on 2.5.
    expect(w[0].sleeve).toEqual([15, 1.25, 5]);
    expect(w[1].weight).toBe(50);
    expect(w[1].sleeve).toEqual([15, 1.25, 2.5]);
    expect(w[2].weight).toBe(50);
  });

  it('rule 9: lighter sets below their range twice → 5 % lighter', () => {
    const lighterFail = (day: string, off: number) => session(day, { reps: M, kind: 'heavy', lighterOff: off, sets: [[52.5, 5, 2], [47.5, 4, 0], [47.5, 4, 0]] });
    const p = prescribe(input({ exercise: ex('bench'), history: [lighterFail('2027-01-13', 0.1), lighterFail('2027-01-17', 0.1)] }));
    expect(p.lighterOff).toBeCloseTo(0.15);
  });

  it('rule 10: the same exercise in two roles is tracked separately', () => {
    const heavy = session('2027-01-17', { reps: M, kind: 'heavy', lighterOff: 0.1, sets: [[52.5, 5, 2]] });
    const light = session('2027-01-19', { role: 'light', reps: [6, 10], sets: [[40, 10, 3], [40, 10, 3], [40, 10, 3]] });
    const p = prescribe(input({ exercise: ex('bench'), history: [heavy, light] }));
    expect(work(p)[0].weight).toBe(52.5); // the light sets hitting the top don't move the heavy set
    const l = prescribe(input({ exercise: ex('bench'), role: 'light', history: [heavy, light] }));
    expect(work(l)[0].weight).toBe(42.5);
  });

  it('rule 11: a new rep range starts from the level, at most 5 % above the last 2 weeks', () => {
    const h = session('2027-01-15', { reps: [8, 10], base: [8, 10], sets: [[40, 10, 3], [40, 10, 3], [40, 10, 3]] });
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(3), history: [h] }));
    // Level 40 × (1 + 13/30) = 57.3; for 7 reps at 2.5 left: 57.3 / (1 + 9.5/30) = 43.5 → cap 42 (5 % over 40) → ≤ 42.
    expect(work(p)[0].weight).toBeLessThanOrEqual(42);
    expect(work(p)[0].weight).toBeGreaterThanOrEqual(39.5);
    expect(p.reason).toMatch(/New rep range/);
  });

  it('rule 12: warm-ups move as few plates as possible', () => {
    const w = warmups(gym, ex('bench'), 'heavy', 52.5);
    expect(w[0]).toMatchObject({ weight: 12.5, reps: 10 });
    expect(w.map((s) => s.weight)).toHaveLength(4);
    let sleeve: Sleeve = [];
    let moves = 0;
    for (const x of [...w.map((s) => s.weight!), 52.5]) {
      const c = changeTo(gym, sleeve, x)!;
      moves += c.moves;
      sleeve = c.sleeve;
    }
    // The mock-up's run (12.5, 20, 32.5, 42.5, 52.5) moves 8 plates; this must not be worse.
    expect(moves).toBeLessThanOrEqual(8);
    for (let i = 1; i < w.length; i++) expect(w[i].weight!).toBeGreaterThan(w[i - 1].weight!);
  });

  it('warm-ups: none when the work weight is the empty bar; light lifts get two', () => {
    expect(warmups(gym, ex('bench'), 'heavy', 12.5)).toEqual([]);
    expect(warmups(gym, ex('rdl'), 'light', 40)).toHaveLength(2);
    expect(warmups(gym, ex('db-row'), 'accessory', 20)).toEqual([]);
  });
});

describe('gaps (§5.4)', () => {
  const h = session('2027-01-01', { reps: [4, 6], kind: 'heavy', lighterOff: 0.1, sets: [[60, 6, 2], [55, 8, 3], [55, 8, 2]] });
  it('7–13 days: same weights as last time', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [h], today: '2027-01-11' }));
    expect(work(p)[0].weight).toBe(60);
    expect(p.reason).toBe('Last session was 10 days ago. Same weights as last time.');
  });
  it('14–27 days: about −10 %, one set fewer, said neutrally', () => {
    const p = prescribe(input({ exercise: ex('bench'), phase: RE(2), history: [{ ...h, reps: [8, 10], base: [8, 10], sets: [{ kind: 'work', weight: 40, reps: 9, reserve: 3 }] }], today: '2027-01-17' }));
    expect(work(p)).toHaveLength(2);
    expect(work(p)[0].weight).toBeGreaterThanOrEqual(35);
    expect(work(p)[0].weight).toBeLessThanOrEqual(37.5);
    expect(p.reason).toMatch(/^Last session was 16 days ago\. Starting a bit lighter/);
  });
  it('28+ days: about −20 %', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [h], today: '2027-02-05' }));
    expect(work(p)[0].weight).toBeGreaterThanOrEqual(45.5);
    expect(work(p)[0].weight).toBeLessThanOrEqual(50.5);
  });
  it('band sessions on a break do not count as having benched', () => {
    const p = prescribe(input({ exercise: ex('bench'), history: [h, { ...h, day: '2027-01-25', light: true }], today: '2027-02-05' }));
    expect(p.reason).toMatch(/35 days ago/);
  });
});

describe('pain and readiness (§5.6)', () => {
  it('pain since last time: no progress', () => {
    const p = prescribe(input({ exercise: ex('bench'), painSinceLast: true, history: [session('2027-01-17', { reps: [4, 6], kind: 'heavy', lighterOff: 0.1, sets: [[52.5, 6, 3]] })] }));
    expect(work(p)[0].weight).toBe(52.5);
    expect(p.reason).toMatch(/Pain/);
  });
  it('one set fewer when feeling low', () => {
    const p = prescribe(input({ exercise: ex('db-row'), role: 'accessory', history: [session('2027-01-17', { exerciseId: 'db-row', role: 'accessory', reps: [8, 15], sets: [[14, 10, 2], [14, 10, 2], [14, 10, 2]] })] }));
    const f = oneSetFewer(p);
    expect(work(f)).toHaveLength(2);
    expect(work(f)[1].ask).toBe(true);
  });
  it('a lighter week: half the sets, about 10 % less', () => {
    const p = prescribe(input({ exercise: ex('db-row'), role: 'accessory', lighterWeek: true, history: [session('2027-01-17', { exerciseId: 'db-row', role: 'accessory', reps: [8, 15], sets: [[20, 10, 2], [20, 10, 2], [20, 10, 2]] })] }));
    expect(work(p)).toHaveLength(2);
    expect(work(p)[0].weight).toBe(18);
  });
});

describe('finding a weight the first time', () => {
  it('dumbbells: the library start, then up when it was easy', () => {
    const p = prescribe(input({ exercise: ex('db-row'), role: 'accessory' }));
    expect(p.mode).toBe('find');
    expect(work(p)[0].weight).toBe(10);
    expect(adjustAfterSet(gym, ex('db-row'), p, MAINTAIN, { kind: 'work', weight: 10, reps: 12, reserve: 5 })?.weight).toBe(12);
    expect(adjustAfterSet(gym, ex('db-row'), p, MAINTAIN, { kind: 'work', weight: 10, reps: 12, reserve: 3 })).toBeUndefined();
  });
  it('bodyweight and timed exercises: reps or seconds in their own range', () => {
    const plank = prescribe(input({ exercise: ex('plank'), role: 'accessory' }));
    expect(work(plank)[0].reps).toBe(20);
    const next = prescribe(input({ exercise: ex('plank'), role: 'accessory', history: [session('2027-01-17', { exerciseId: 'plank', role: 'accessory', reps: [20, 60], sets: [['', 60, 2], ['', 60, 2], ['', 60, 2]] })] }));
    expect(work(next)[0].reps).toBe(65);
  });
});
