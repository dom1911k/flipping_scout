import { describe, expect, it } from 'vitest';
import { inQuiet, reminderTime, shouldRemind } from './reminder';

describe('meal reminders (§6.1, §10.4)', () => {
  it('rings 45 minutes after the meal', () => {
    expect(reminderTime('13:00')).toBe('13:45');
    expect(reminderTime('23:30')).toBe('00:15');
  });
  it('stays quiet from 21:30 to 08:00', () => {
    expect(inQuiet('21:29')).toBe(false);
    expect(inQuiet('21:30')).toBe(true);
    expect(inQuiet('03:00')).toBe(true);
    expect(inQuiet('07:59')).toBe(true);
    expect(inQuiet('08:00')).toBe(false);
  });
  it('only for a meal not logged, at most 3 a day', () => {
    expect(shouldRemind({ at: '13:45', logged: false, sentToday: 0 })).toBe(true);
    expect(shouldRemind({ at: '13:45', logged: true, sentToday: 0 })).toBe(false);
    expect(shouldRemind({ at: '13:45', logged: false, sentToday: 3 })).toBe(false);
    expect(shouldRemind({ at: '21:45', logged: false, sentToday: 0 })).toBe(false);
  });
});
