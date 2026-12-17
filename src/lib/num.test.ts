import { describe, expect, it } from 'vitest';
import { fmtKg, fmtNum, parseNum } from './num';

describe('number entry (§10.4)', () => {
  it('accepts comma and dot', () => {
    expect(parseNum('82,5')).toBe(82.5);
    expect(parseNum('82.5')).toBe(82.5);
    expect(parseNum(' 650 ')).toBe(650);
  });
  it('empty or not a number stays unknown, never 0', () => {
    expect(parseNum('')).toBeUndefined();
    expect(parseNum('abc')).toBeUndefined();
    expect(parseNum('1.2.3')).toBeUndefined();
    expect(parseNum(',')).toBeUndefined();
  });
  it('shows numbers plainly', () => {
    expect(fmtNum(1330)).toBe('1,330');
    expect(fmtKg(52.5)).toBe('52.5');
    expect(fmtKg(1.25)).toBe('1.25');
    expect(fmtKg(80)).toBe('80');
  });
});
