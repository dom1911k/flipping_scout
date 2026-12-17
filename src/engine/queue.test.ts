import { describe, expect, it } from 'vitest';
import { PROGRAMMES } from './programme';
import { learnedPace, lighterWeekDue, lowDay, minutesLeft, nextInQueue, planLine, queueFrom, sameMusclesAsYesterday, weekday, weekDots } from './queue';

const ul = PROGRAMMES[0];

describe('the queue (§5.1)', () => {
  it('starts with Upper A and moves on after any session', () => {
    expect(nextInQueue(ul, []).name).toBe('Upper A');
    expect(nextInQueue(ul, [{ day: '2027-01-04', templateId: 'upper-a' }]).name).toBe('Lower A');
    expect(nextInQueue(ul, [{ day: '2027-01-04', templateId: 'lower-b' }]).name).toBe('Upper A');
  });
  it('a missed day changes nothing: the next one simply waits', () => {
    const done = [{ day: '2027-01-04', templateId: 'upper-a' }];
    expect(nextInQueue(ul, done).name).toBe('Lower A'); // still Lower A three days later
  });
  it('free sessions fill a dot but do not move the queue', () => {
    const done = [{ day: '2027-01-04', templateId: 'upper-a' }, { day: '2027-01-05' }];
    expect(nextInQueue(ul, done).name).toBe('Lower A');
    expect(weekDots(done, '2027-01-06').filled).toBe(2);
  });
  it('shows the queue from the next one', () => {
    expect(queueFrom(ul, ul.sessions[2]).map((s) => s.name)).toEqual(['Upper B', 'Lower B', 'Upper A', 'Lower A']);
  });
});

describe('week dots (§5.1)', () => {
  it('4 dots that fill up, more if I do more, reset on Monday', () => {
    const done = ['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08', '2027-01-09'].map((day) => ({ day }));
    expect(weekDots(done, '2027-01-06')).toEqual({ filled: 2, total: 4 });
    expect(weekDots(done, '2027-01-10')).toEqual({ filled: 5, total: 5 });
    expect(weekDots(done, '2027-01-11')).toEqual({ filled: 0, total: 4 }); // Monday
  });
});

describe('preferred days (§5.1)', () => {
  // 2027-01-05 is a Tuesday.
  it('knows the weekday', () => expect(weekday('2027-01-04')).toBe(0));
  it('a training day: "planned for this evening"', () => {
    expect(planLine({ today: '2027-01-05', days: [1, 3, 5], time: '18:30', next: 'Lower A', trainedToday: false }).text).toBe('Lower A, planned for this evening');
  });
  it('a rest day: "Rest day. Next: Lower A, probably tomorrow"', () => {
    expect(planLine({ today: '2027-01-04', days: [1, 3, 5], next: 'Lower A', trainedToday: false }).text).toBe('Rest day. Next: Lower A, probably tomorrow');
    expect(planLine({ today: '2027-01-06', days: [1, 3, 5], next: 'Lower A', trainedToday: false }).text).toBe('Rest day. Next: Lower A, probably tomorrow');
    expect(planLine({ today: '2027-01-09', days: [1, 3], next: 'Lower A', trainedToday: false }).text).toBe('Rest day. Next: Lower A, probably on Tuesday');
  });
  it('after training on a training day, the next one is shown as a rest-day line', () => {
    expect(planLine({ today: '2027-01-05', days: [1, 3], next: 'Upper B', trainedToday: true }).text).toBe('Rest day. Next: Upper B, probably on Thursday');
  });
  it('same muscles as yesterday are named', () => {
    expect(sameMusclesAsYesterday([{ day: '2027-01-04', muscles: ['chest', 'triceps'] }], '2027-01-05', ['chest', 'back'])).toEqual(['chest']);
    expect(sameMusclesAsYesterday([{ day: '2027-01-03', muscles: ['chest'] }], '2027-01-05', ['chest'])).toEqual([]);
  });
});

describe('readiness and the lighter week', () => {
  it('two of three low → a low day', () => {
    expect(lowDay({ sleep: 'low', energy: 'low', soreness: 'ok' })).toBe(true);
    expect(lowDay({ sleep: 'low', energy: 'ok', soreness: 'good' })).toBe(false);
  });
  it('offered after 6 steady weeks, not before', () => {
    const sessions = [];
    for (let w = 0; w < 6; w++) for (const d of [0, 2, 4]) sessions.push({ day: new Date(Date.UTC(2027, 0, 4 + w * 7 + d)).toISOString().slice(0, 10) });
    expect(lighterWeekDue({ today: '2027-02-15', sessions, since: '2027-01-04', mainLiftsDroppingTwice: 0, runDownSessions: 0 })).toBe(true);
    expect(lighterWeekDue({ today: '2027-02-08', sessions, since: '2027-01-04', mainLiftsDroppingTwice: 0, runDownSessions: 0 })).toBe(false);
  });
  it('earlier when two main lifts drop twice and I feel run down', () => {
    expect(lighterWeekDue({ today: '2027-01-20', sessions: [], since: '2027-01-04', mainLiftsDroppingTwice: 2, runDownSessions: 2 })).toBe(true);
  });
});

describe('time left (§5.7)', () => {
  it('defaults until there are enough sets to learn from, then my pace', () => {
    expect(learnedPace({ main: [200], accessory: [] })).toEqual({ main: 210, accessory: 110 });
    expect(learnedPace({ main: [180, 190, 200, 170, 185, 175, 3000], accessory: [] }).main).toBe(185);
  });
  it('remaining sets × pace', () => {
    expect(minutesLeft({ main: 3, warmups: 0, accessory: 6 }, { main: 200, accessory: 100 })).toBe(20);
  });
});
