import { describe, expect, it } from 'vitest';
import { painAction, repeatedArea } from './pain';

describe('pain button (§5.6)', () => {
  it('0–2: note it and carry on', () => {
    expect(painAction({ area: 'knee', level: 0, sharp: false, numb: false })).toBe('note');
    expect(painAction({ area: 'knee', level: 2, sharp: false, numb: false })).toBe('note');
  });
  it('3–5: stop this exercise, swap, no progress', () => {
    expect(painAction({ area: 'knee', level: 3, sharp: false, numb: false })).toBe('swap');
    expect(painAction({ area: 'knee', level: 5, sharp: false, numb: false })).toBe('swap');
  });
  it('6+, sharp, or numbness: end the movement and get it checked', () => {
    expect(painAction({ area: 'knee', level: 6, sharp: false, numb: false })).toBe('stop');
    expect(painAction({ area: 'knee', level: 1, sharp: true, numb: false })).toBe('stop');
    expect(painAction({ area: 'knee', level: 1, sharp: false, numb: true })).toBe('stop');
  });
  it('the same area 3 times in 3 weeks → suggest a doctor or physio', () => {
    const logs = [
      { day: '2027-01-01', area: 'shoulder' as const, level: 4 },
      { day: '2027-01-08', area: 'shoulder' as const, level: 3 },
      { day: '2027-01-15', area: 'shoulder' as const, level: 5 },
    ];
    expect(repeatedArea(logs, 'shoulder', '2027-01-20')).toBe(true);
    expect(repeatedArea(logs, 'shoulder', '2027-01-25')).toBe(false); // the first is now older than 21 days
    expect(repeatedArea(logs, 'knee', '2027-01-20')).toBe(false);
    expect(repeatedArea(logs.map((l) => ({ ...l, level: 2 })), 'shoulder', '2027-01-20')).toBe(false);
  });
});
