import { describe, expect, it } from 'vitest';
import { askAboutYesterday, BETWEEN, dayStatus, mealAt, mealNumbers, nextMeal, roughGuess, sortSaved, totals, usualFor, type Anchor, type Entry } from './food';
import { DEFAULT_ANCHORS } from './tuning';

const anchors: Anchor[] = DEFAULT_ANCHORS.map((a) => ({ ...a }));
const e = (meal: string, kind: Entry['kind'] = 'food', kcal?: number, protein?: number, estimate?: boolean): Entry => ({ id: meal + kind, day: '2026-12-16', meal, at: 0, kind, kcal, protein, estimate });

describe('the + button picks the meal from the time (§6.2)', () => {
  it('near a meal time: that meal', () => {
    expect(mealAt(anchors, '08:30')).toBe('breakfast');
    expect(mealAt(anchors, '13:40')).toBe('lunch');
    expect(mealAt(anchors, '20:30')).toBe('dinner');
  });
  it('far from every meal: between meals', () => {
    expect(mealAt(anchors, '11:00')).toBe(BETWEEN);
    expect(mealAt(anchors, '23:30')).toBe(BETWEEN);
  });
  it('the next meal skips what is logged', () => {
    expect(nextMeal(anchors, '10:00', new Set(['breakfast']))?.id).toBe('lunch');
    expect(nextMeal(anchors, '10:00', new Set())?.id).toBe('breakfast');
  });
});

describe('day status (§6.2)', () => {
  it('no entries: not tracked', () => expect(dayStatus(anchors, []).status).toBe('not-tracked'));
  it('every main meal logged or skipped: complete; the snack is optional', () => {
    expect(dayStatus(anchors, [e('breakfast'), e('lunch', 'skipped'), e('dinner')]).status).toBe('complete');
  });
  it('a main meal missing: still open, and named', () => {
    const d = dayStatus(anchors, [e('breakfast'), e('lunch')]);
    expect(d.status).toBe('open');
    expect(d.missing.map((a) => a.id)).toEqual(['dinner']);
  });
  it('"Don’t know" makes it partial', () => expect(dayStatus(anchors, [e('breakfast'), e('lunch'), e('dinner', 'unknown')]).status).toBe('partial'));
  it('next morning asks about one or two missing meals, not about an untracked day', () => {
    expect(askAboutYesterday(anchors, [e('breakfast')]).map((a) => a.id)).toEqual(['lunch', 'dinner']);
    expect(askAboutYesterday(anchors, [])).toEqual([]);
    expect(askAboutYesterday(anchors, [e('snack')])).toEqual([]);
  });
});

describe('numbers', () => {
  it('rough guess: 400 / 650 / 900 kcal, 15 / 30 / 45 g', () => {
    expect(roughGuess('normal', 'high')).toEqual({ kcal: 650, protein: 45 });
    expect(roughGuess('small', 'low')).toEqual({ kcal: 400, protein: 15 });
  });
  it('totals skip skipped meals and remember estimates', () => {
    const t = totals([e('breakfast', 'food', 520, 32), e('lunch', 'skipped'), e('dinner', 'food', 650, 30, true)]);
    expect(t).toEqual({ kcal: 1170, protein: 62, estimate: true, missingKcal: 0 });
  });
  it('an unknown number stays unknown, never 0', () => {
    expect(mealNumbers([{ name: 'Tea' }])).toEqual({ kcal: undefined, protein: undefined });
    expect(mealNumbers([{ name: 'Oats', kcal: 300, protein: 10 }, { name: 'Tea' }])).toEqual({ kcal: 300, protein: 10 });
  });
});

describe('usual and saved meals', () => {
  const usuals = [
    { id: 'a', anchor: 'breakfast', weekend: false, name: 'Oats', items: [] },
    { id: 'b', anchor: 'breakfast', weekend: true, name: 'Eggs', items: [] },
  ];
  it('weekend variant on Saturday and Sunday', () => {
    expect(usualFor(usuals, 'breakfast', '2026-12-19')?.name).toBe('Eggs'); // Saturday
    expect(usualFor(usuals, 'breakfast', '2026-12-16')?.name).toBe('Oats'); // Wednesday
    expect(usualFor(usuals.slice(0, 1), 'breakfast', '2026-12-20')?.name).toBe('Oats'); // no weekend one
  });
  it('saved meals sorted by what I eat at this meal', () => {
    const m = (name: string, uses: Record<string, number>) => ({ id: name, name, items: [], uses });
    expect(sortSaved([m('Curry', { dinner: 5 }), m('Wrap', { lunch: 3 }), m('Salmon rice', { dinner: 7 })], 'dinner').map((x) => x.name)).toEqual(['Salmon rice', 'Curry', 'Wrap']);
  });
});
