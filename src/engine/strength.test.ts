import { describe, expect, it } from 'vitest';
import { bestOf, bestRecord, currentLevel, estimatedMax, firstGuess, weightFor } from './strength';
import type { ExerciseHistory } from './types';

const h = (day: string, sets: [number, number, number?][], light = false): ExerciseHistory => ({
  day,
  exerciseId: 'bench',
  role: 'heavy',
  reps: [4, 6],
  light,
  sets: sets.map(([weight, reps, reserve]) => ({ kind: 'work', weight, reps, reserve })),
});

describe('estimated max (§5.3)', () => {
  it('weight × (1 + (reps + reserve) / 30)', () => {
    expect(estimatedMax(60, 8, 2)).toBeCloseTo(80);
    expect(estimatedMax(100, 1, 0)).toBeCloseTo(103.33, 1);
  });
  it('only with reps + reserve of 12 or less', () => {
    expect(estimatedMax(40, 10, 2)).toBeDefined();
    expect(estimatedMax(40, 10, 3)).toBeUndefined();
    expect(estimatedMax(20, 15)).toBeUndefined();
  });
  it('no weight, no estimate', () => {
    expect(estimatedMax(undefined, 8, 2)).toBeUndefined();
    expect(estimatedMax(0, 8, 2)).toBeUndefined();
  });
  it('turns around to a weight for a set', () => {
    expect(weightFor(80, 8, 2)).toBeCloseTo(60);
  });
  it('ignores warm-ups when finding the best set', () => {
    expect(bestOf([{ kind: 'warmup', weight: 100, reps: 2 }, { kind: 'work', weight: 50, reps: 5, reserve: 1 }])).toBeCloseTo(60);
  });
});

describe('current level (§5.3)', () => {
  it('averages the best set of the last 3 times', () => {
    const level = currentLevel([
      h('2026-12-01', [[60, 8, 2]]), // 80
      h('2026-12-04', [[45, 10, 2], [50, 5, 1]]), // best 63
      h('2026-12-08', [[66, 5, 0]]), // 77
      h('2026-12-11', [[60, 8, 2], [30, 5, 0]]), // 80
    ]);
    expect(level).toBeCloseTo((63 + 77 + 80) / 3);
  });
  it('band sessions on a break do not count', () => {
    expect(currentLevel([h('2026-12-01', [[60, 8, 2]]), h('2026-12-05', [[20, 8, 2]], true)])).toBeCloseTo(80);
  });
  it('no usable set, no level', () => {
    expect(currentLevel([])).toBeUndefined();
    expect(currentLevel([h('2026-12-01', [[20, 20, 3]])])).toBeUndefined();
  });
});

describe('first guess from old records (§5.3)', () => {
  it('65 % under 4 weeks, 60 % at 4–8 weeks, 50 % beyond', () => {
    expect(firstGuess(100, 'under4w')).toBe(65);
    expect(firstGuess(100, 'w4to8')).toBe(60);
    expect(firstGuess(100, 'm2to6')).toBe(50);
    expect(firstGuess(100, 'longer')).toBe(50);
  });
  it('best record: weight × reps from memory counts with no reserve', () => {
    expect(bestRecord([{ exerciseId: 'bench', weight: 90, reps: 5, when: 'summer 2023', exact: false }])).toBeCloseTo(105);
    expect(bestRecord([])).toBeUndefined();
  });
});
