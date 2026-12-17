import { describe, expect, it } from 'vitest';
import { bests, recordsIn, shareOfBest } from './records';
import type { ExerciseHistory } from './types';

const h = (day: string, weight: number, reps: number, reserve?: number): ExerciseHistory => ({
  day,
  exerciseId: 'bench',
  role: 'heavy',
  reps: [4, 6],
  sets: [{ kind: 'heavy', weight, reps, reserve }],
});
const old = [{ exerciseId: 'bench', weight: 90, reps: 5, when: 'summer 2023', exact: false }];

describe('records (§5.5, §9)', () => {
  it('all-time includes old records, since my return does not', () => {
    const b = bests([h('2027-01-04', 50, 6, 2), h('2027-01-11', 52.5, 5, 2)], old);
    expect(b.sinceReturn?.weight).toBe(52.5);
    expect(b.allTime?.weight).toBe(90);
    expect(b.allTime?.old).toBeDefined();
  });
  it('notices a best since my return by itself', () => {
    const r = recordsIn([{ kind: 'heavy', weight: 55, reps: 5, reserve: 2 }], [h('2027-01-04', 52.5, 5, 2)], old);
    expect(r?.kind).toBe('since-return');
    expect(r?.previous?.weight).toBe(52.5);
  });
  it('an all-time record beats the old one', () => {
    const r = recordsIn([{ kind: 'heavy', weight: 95, reps: 5, reserve: 1 }], [h('2027-01-04', 80, 5, 2)], old);
    expect(r?.kind).toBe('all-time');
  });
  it('the first time a lift is done is not a record', () => {
    expect(recordsIn([{ kind: 'heavy', weight: 40, reps: 8, reserve: 4 }], [], [])).toBeUndefined();
  });
  it('more reps at a lighter weight can be the record', () => {
    expect(recordsIn([{ kind: 'work', weight: 50, reps: 9, reserve: 1 }], [h('2027-01-04', 55, 4, 1)], [])?.kind).toBe('since-return');
  });
  it('equal is not a record; warm-ups never are', () => {
    expect(recordsIn([{ kind: 'heavy', weight: 52.5, reps: 5, reserve: 2 }], [h('2027-01-04', 52.5, 5, 2)], [])).toBeUndefined();
    expect(recordsIn([{ kind: 'warmup', weight: 100, reps: 5 }], [h('2027-01-04', 52.5, 5, 2)], [])).toBeUndefined();
  });
  it('share of the old best', () => {
    expect(shareOfBest(82, { max: 100, weight: 90, reps: 5 })).toBe(82);
  });
});
