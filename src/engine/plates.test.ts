import { describe, expect, it } from 'vitest';
import { presetGym } from './gym';
import {
  barbellLoads,
  changeTo,
  describeChange,
  dumbbellLoads,
  pickWorkedOut,
  roundDown,
  sleeveAfter,
  sleeveFor,
  stepSize,
  stepUp,
} from './plates';

const gym = presetGym();

describe('loadable weights', () => {
  it('my gym loads 12.5 to 80 kg in 2.5 kg steps', () => {
    const loads = barbellLoads(gym);
    expect(loads[0]).toBe(12.5);
    expect(loads[loads.length - 1]).toBe(80);
    expect(loads).toHaveLength(28);
    for (let i = 1; i < loads.length; i++) expect(loads[i] - loads[i - 1]).toBeCloseTo(2.5);
  });

  it('two pairs of a plate count twice', () => {
    const g = { ...gym, plates: [{ kg: 20, pairs: 2, color: '' }] };
    expect(barbellLoads(g)).toEqual([12.5, 52.5, 92.5]);
  });

  it('dumbbells: adjustable by step, or fixed pairs', () => {
    expect(dumbbellLoads({ kind: 'adjustable', min: 2, max: 10, step: 2 })).toEqual([2, 4, 6, 8, 10]);
    expect(dumbbellLoads({ kind: 'adjustable', min: 1.25, max: 3.75, step: 1.25 })).toEqual([1.25, 2.5, 3.75]);
    expect(dumbbellLoads({ kind: 'fixed', weights: [10, 5, 7.5, 5] })).toEqual([5, 7.5, 10]);
    expect(dumbbellLoads({ kind: 'none' })).toEqual([]);
  });

  it('a weight that cannot be made rounds down, never up', () => {
    const loads = barbellLoads(gym);
    expect(roundDown(loads, 53.7)).toBe(52.5);
    expect(roundDown(loads, 52.5)).toBe(52.5);
    expect(roundDown(loads, 5)).toBe(12.5); // below the bar: the empty bar
    expect(roundDown(loads, 200)).toBe(80); // more than I own: everything
  });

  it('steps up by the smallest step; nothing above the top', () => {
    const loads = barbellLoads(gym);
    expect(stepUp(loads, 50)).toBe(52.5);
    expect(stepUp(loads, 50, 2)).toBe(55);
    expect(stepSize(loads, 50)).toBe(2.5);
    expect(stepSize(loads, 80)).toBe(0);
    expect(stepUp(loads, 80)).toBe(80);
  });
});

describe('plates on the sleeve', () => {
  it('heaviest inside, fewest plates', () => {
    expect(sleeveFor(gym, 52.5)).toEqual([15, 5]);
    expect(sleeveFor(gym, 42.5)).toEqual([15]); // 15, not 10 + 5
    expect(sleeveFor(gym, 12.5)).toEqual([]);
    expect(sleeveFor(gym, 80)).toEqual([15, 10, 5, 2.5, 1.25]);
    expect(sleeveFor(gym, 13)).toBeNull();
  });

  it('a change takes off from the outside, then puts on', () => {
    const c = changeTo(gym, [15, 5], 47.5)!;
    expect(c.off).toEqual([5]);
    expect(c.on).toEqual([2.5]);
    expect(c.sleeve).toEqual([15, 2.5]);
    expect(c.moves).toBe(2);
    expect(describeChange(c, false)).toBe('Take off 5, put on 2.5 kg, each side');
  });

  it('adds on the outside instead of rebuilding the stack', () => {
    // 15 + 1.25 on, going to 15 + 2.5 + 1.25: just add the 2.5 outside.
    const c = changeTo(gym, [15, 1.25], 50)!;
    expect(c.off).toEqual([]);
    expect(c.on).toEqual([2.5]);
    expect(c.sleeve).toEqual([15, 1.25, 2.5]);
    expect(describeChange(c, false)).toBe('Add 2.5 kg on each side');
  });

  it('describes loading an empty bar and stripping it', () => {
    expect(describeChange(changeTo(gym, [], 32.5)!, true)).toBe('Load 10 kg on each side');
    expect(describeChange(changeTo(gym, [10], 12.5)!, false)).toBe('Take everything off: empty bar');
    expect(describeChange(changeTo(gym, [10], 32.5)!, false)).toBe('Same plates');
  });

  it('follows a session from the empty bar', () => {
    expect(sleeveAfter(gym, [12.5, 32.5, 42.5, 52.5])).toEqual([15, 5]);
  });
});

describe('rule 12: fewer plate changes for worked-out weights', () => {
  it('picks the weight within 2.5 kg that needs the fewest plates moved', () => {
    // Heavy set 55 (15 + 5 + 1.25 a side); −10 % is 49.5. 50 is closer but needs 4 moves
    // (off 1.25 and 5, on 2.5 and 1.25); 47.5 needs 3 (off 1.25 and 5, on 2.5). 47.5 it is.
    expect(pickWorkedOut(gym, 'barbell', 49.5, { from: [15, 5, 1.25] })).toBe(47.5);
    // 15 a side (42.5) and a target of 44: staying at 42.5 moves nothing, 45 moves one plate.
    expect(pickWorkedOut(gym, 'barbell', 44, { from: [15] })).toBe(42.5);
  });

  it('on a tie, the closer weight, then the lighter', () => {
    // From an empty bar every weight within ±2.5 of 30 needs plates; 32.5 (10) and 27.5 (5 + 2.5)…
    // 32.5 = one plate, 30 = 5 + 2.5 + 1.25 (3), 27.5 = 5 + 2.5 (2): one plate wins.
    expect(pickWorkedOut(gym, 'barbell', 30, { from: [] })).toBe(32.5);
    // From 15 on the bar, 42.5 (no change) beats everything near 41.
    expect(pickWorkedOut(gym, 'barbell', 41, { from: [15] })).toBe(42.5);
  });

  it('never goes above a cap', () => {
    expect(pickWorkedOut(gym, 'barbell', 41, { from: [15], max: 41 })).toBe(40);
  });

  it('dumbbells have no plates: the nearest weight', () => {
    expect(pickWorkedOut(gym, 'dumbbell', 9.1)).toBe(10);
    expect(pickWorkedOut(gym, 'dumbbell', 9.1, { max: 9.1 })).toBe(8);
  });

  it('outside the loadable range it stays inside it', () => {
    expect(pickWorkedOut(gym, 'barbell', 6)).toBe(12.5);
    expect(pickWorkedOut(gym, 'barbell', 120)).toBe(80);
  });
});
