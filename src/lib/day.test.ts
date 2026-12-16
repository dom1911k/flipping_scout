import { describe, expect, it } from 'vitest';
import { addDays, afterMidnight, dayKey, daysBetween, weekStart } from './day';

const BERLIN = 'Europe/Berlin';
const TOKYO = 'Asia/Tokyo';
const at = (iso: string) => Date.parse(iso);

describe('the app day starts at 04:00', () => {
  it('counts 03:59 as the day before and 04:00 as the new day', () => {
    expect(dayKey(at('2026-12-16T03:59:00+01:00'), BERLIN)).toBe('2026-12-15');
    expect(dayKey(at('2026-12-16T04:00:00+01:00'), BERLIN)).toBe('2026-12-16');
    expect(afterMidnight(at('2026-12-16T01:30:00+01:00'), BERLIN)).toBe(true);
    expect(afterMidnight(at('2026-12-16T12:00:00+01:00'), BERLIN)).toBe(false);
  });

  it('a late dinner at 01:00 on New Year belongs to New Year’s Eve', () => {
    expect(dayKey(at('2027-01-01T01:00:00+01:00'), BERLIN)).toBe('2026-12-31');
  });

  it('uses the zone the phone is in now (travel)', () => {
    // 20:00 in Berlin is 04:00 the next morning in Tokyo.
    const t = at('2026-12-16T20:00:00+01:00');
    expect(dayKey(t, BERLIN)).toBe('2026-12-16');
    expect(dayKey(t, TOKYO)).toBe('2026-12-17');
    // 19:30 in Berlin is 03:30 in Tokyo: still the 16th there.
    expect(dayKey(at('2026-12-16T19:30:00+01:00'), TOKYO)).toBe('2026-12-16');
  });

  it('is right on the days the clocks change', () => {
    // Spring forward (29 March 2026): 04:30 summer time is already the new day.
    expect(dayKey(at('2026-03-29T04:30:00+02:00'), BERLIN)).toBe('2026-03-29');
    expect(dayKey(at('2026-03-29T03:30:00+02:00'), BERLIN)).toBe('2026-03-28');
    // Fall back (25 October 2026): 02:30 happens twice, both before 04:00.
    expect(dayKey(at('2026-10-25T02:30:00+02:00'), BERLIN)).toBe('2026-10-24');
    expect(dayKey(at('2026-10-25T02:30:00+01:00'), BERLIN)).toBe('2026-10-24');
    expect(dayKey(at('2026-10-25T04:00:00+01:00'), BERLIN)).toBe('2026-10-25');
  });

  it('falls back to the phone’s own zone when none is given', () => {
    const local = new Date(2026, 11, 16, 3, 0).getTime();
    expect(dayKey(local)).toBe('2026-12-15');
    expect(dayKey(new Date(2026, 11, 16, 9, 0).getTime())).toBe('2026-12-16');
  });
});

describe('calendar helpers', () => {
  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('weeks start on Monday', () => {
    expect(weekStart('2026-12-16')).toBe('2026-12-14'); // Wednesday
    expect(weekStart('2026-12-14')).toBe('2026-12-14'); // Monday
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // Sunday
  });

  it('counts days between two dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-16')).toBe(15);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });
});
