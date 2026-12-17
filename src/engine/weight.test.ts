import { describe, expect, it } from 'vitest';
import { collecting, reallyWeight, trend, trendChange, waterJump } from './weight';

describe('weight trend (§7)', () => {
  it('starts at the first weigh-in and moves by 1 − e^(−days/10)', () => {
    const t = trend([
      { day: '2026-12-01', kg: 84 },
      { day: '2026-12-02', kg: 83 },
    ]);
    expect(t[0].trend).toBe(84);
    // 84 + (83 − 84) × (1 − e^−0.1) = 84 − 0.0952
    expect(t[1].trend).toBeCloseTo(83.9, 1);
  });
  it('a longer gap moves it further', () => {
    const t = trend([
      { day: '2026-12-01', kg: 84 },
      { day: '2026-12-11', kg: 83 },
    ]);
    expect(t[1].trend).toBeCloseTo(84 - (1 - Math.exp(-1)), 2);
  });
  it('one per day, the last one counts, in date order', () => {
    const t = trend([
      { day: '2026-12-02', kg: 83 },
      { day: '2026-12-01', kg: 84 },
      { day: '2026-12-02', kg: 82.8 },
    ]);
    expect(t.map((p) => p.kg)).toEqual([84, 82.8]);
  });
  it('collecting until the 5th weigh-in', () => {
    expect(collecting(3)).toBe('Collecting, 3 of 5');
    expect(collecting(5)).toBeUndefined();
  });
  it('water note above 1 kg, "Really?" above 5 kg', () => {
    expect(waterJump(84, 85.2)).toBe(true);
    expect(waterJump(84, 84.8)).toBe(false);
    expect(reallyWeight(84, 90)).toBe(true);
    expect(reallyWeight(84, 84.4)).toBe(false);
  });
  it('trend change over a week', () => {
    const pts = trend(Array.from({ length: 15 }, (_, i) => ({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, kg: 84 - i * 0.1 })));
    expect(trendChange(pts, 7)).toBeLessThan(0);
  });
});
