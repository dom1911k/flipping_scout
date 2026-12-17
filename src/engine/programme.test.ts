import { describe, expect, it } from 'vitest';
import { presetGym, travelGym } from './gym';
import { LIBRARY } from './library';
import { candidates, fill, PROGRAMMES, sized, swapOptions, template, type FillContext } from './programme';

const ctx = (o: Partial<FillContext> = {}): FillContext => ({
  gym: presetGym(),
  exercises: LIBRARY,
  prefs: {},
  sore: [],
  stopped: [],
  chosen: {},
  ...o,
});
const names = (blocks: ReturnType<typeof fill>) => blocks.map((b) => b.map((s) => s.exercise.id));

describe('library (§5.2)', () => {
  it('ships 50–60 exercises, each with everything the spec asks for', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(50);
    expect(LIBRARY.length).toBeLessThanOrEqual(60);
    for (const e of LIBRARY) {
      expect(e.cues.length, e.id).toBeGreaterThanOrEqual(2);
      expect(e.cues.length, e.id).toBeLessThanOrEqual(3);
      expect(e.muscles.length, e.id).toBeGreaterThan(0);
      expect(e.reps[0], e.id).toBeLessThan(e.reps[1]);
      expect(e.swapGroup, e.id).toBeTruthy();
    }
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
  });
});

describe('the default programme in my gym (§5.1, §5.2)', () => {
  it('Upper A: bench, a row, then pairs', () => {
    const b = names(fill(template('upper-a')!, ctx()));
    expect(b[0]).toEqual(['bench']);
    expect(b[1]).toEqual(['db-row']);
    expect(b[2]).toHaveLength(2);
    expect(b[3]).toHaveLength(2);
  });
  it('the heavy lifts are bench, squat, overhead press, deadlift', () => {
    const mains = PROGRAMMES[0].sessions.map((t) => fill(t, ctx())[0][0].exercise.id);
    expect(mains).toEqual(['bench', 'squat', 'ohp', 'deadlift']);
  });
  it('Lower A takes the Romanian deadlift as the light hinge', () => {
    expect(fill(template('lower-a')!, ctx())[1][0].exercise.id).toBe('rdl');
  });
  it('Upper B: the bench press again, in its lighter role (§5.2, rule 10)', () => {
    const s = fill(template('upper-b')!, ctx())[2][0];
    expect(s.exercise.id).toBe('bench');
    expect(s.slot.role).toBe('light');
  });
  it('a liked accessory never takes the heavy slot', () => {
    expect(fill(template('upper-a')!, ctx({ prefs: { 'db-bench': 'like' } }))[0][0].exercise.id).toBe('bench');
  });
  it('never pairs two barbell set-ups in a superset', () => {
    for (const p of PROGRAMMES)
      for (const t of p.sessions)
        for (const block of fill(t, ctx())) {
          const barbells = block.filter((s) => s.exercise.needs.includes('barbell'));
          expect(barbells.length, `${t.id}`).toBeLessThanOrEqual(1);
        }
  });
  it('never repeats an exercise within a session', () => {
    for (const p of PROGRAMMES)
      for (const t of p.sessions) {
        const ids = fill(t, ctx()).flat().map((s) => s.exercise.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
  });
});

describe('preferences, injuries and equipment', () => {
  it('only Like it and Fine are ever suggested', () => {
    const c = ctx({ prefs: { 'db-row': 'dont', 'chest-supported-row': 'cant' } });
    const row = fill(template('upper-a')!, c)[1][0].exercise.id;
    expect(['db-row', 'chest-supported-row']).not.toContain(row);
  });
  it('Like it wins over the usual choice', () => {
    expect(fill(template('upper-a')!, ctx({ prefs: { 'band-row': 'like' } }))[1][0].exercise.id).toBe('band-row');
  });
  it('a shoulder that hurts now: no shoulder-heavy pressing where there is another way', () => {
    const blocks = fill(template('upper-a')!, ctx({ sore: ['shoulder'] }));
    expect(blocks[0][0].exercise.id).toBe('db-floor-press');
  });
  it('an old shoulder injury only reorders close choices: the bench stays', () => {
    expect(fill(template('upper-a')!, ctx({ careful: ['shoulder'] }))[0][0].exercise.id).toBe('bench');
  });
  it('swap for good sticks', () => {
    expect(fill(template('upper-a')!, ctx({ chosen: { 'upper-a/hpull': 'band-row' } }))[1][0].exercise.id).toBe('band-row');
  });
  it('a travel profile with bands only still gives a session', () => {
    const g = travelGym('t', presetGym().bands);
    const blocks = fill(template('upper-a')!, ctx({ gym: g }));
    expect(blocks.flat().every((s) => s.exercise.needs.every((n) => n === 'bands'))).toBe(true);
    expect(blocks[0][0].exercise.id).toBe('push-up');
  });
  it('no pull-up bar: no pull-ups', () => {
    const g = { ...presetGym(), pullupBar: false };
    expect(candidates(template('upper-a')!.blocks[2].slots[1], ctx({ gym: g })).map((e) => e.id)).not.toContain('pull-up');
  });
  it('swapping after pain offers only exercises that spare the joint', () => {
    const s = template('upper-a')!.blocks[0].slots[0];
    const opts = swapOptions(s, 'bench', ctx(), ['shoulder']);
    expect(opts.length).toBeGreaterThan(0);
    expect(opts.every((e) => !e.joints.includes('shoulder'))).toBe(true);
  });
});

describe('sizes (§5.1)', () => {
  const blocks = fill(template('upper-a')!, ctx());
  it('Short: main lift plus one pair', () => {
    const s = sized(blocks, 'short');
    expect(s).toHaveLength(2);
    expect(s[0][0].exercise.id).toBe('bench');
    expect(s[1]).toHaveLength(2);
  });
  it('Minimum: one main lift', () => {
    expect(names(sized(blocks, 'minimum'))).toEqual([['bench']]);
  });
});
