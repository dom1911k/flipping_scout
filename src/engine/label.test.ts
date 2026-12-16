import { describe, expect, it } from 'vitest';
import { checkLabel, parseNumber, readLabel, type Line, type Word } from './label';

/**
 * Lays out a nutrition table the way the phone's text recognition reports it: every cell is
 * a line, every word has a box. Columns at x = 20, 400 and 640; rows 40 px apart.
 */
function table(rows: (string | [string, number])[][], o: { colX?: number[]; rowH?: number } = {}): Line[] {
  const colX = o.colX ?? [20, 400, 640];
  const rowH = o.rowH ?? 40;
  const lines: Line[] = [];
  rows.forEach((cells, r) => {
    cells.forEach((cell, c) => {
      if (cell === '') return;
      const [text, dy] = typeof cell === 'string' ? [cell, 0] : cell;
      const y = 100 + r * rowH + dy;
      let x = colX[c];
      const elements: Word[] = text.split(' ').map((t) => {
        const w: Word = { text: t, box: [x, y, x + t.length * 14, y + 24] };
        x += t.length * 14 + 10;
        return w;
      });
      lines.push({ text, box: [colX[c], y, x - 10, y + 24], elements });
    });
  });
  return lines;
}

const OATS: string[][] = [
  ['Nährwerte', 'pro 100 g', 'pro Portion (40 g)'],
  ['Energie', '1580 kJ / 377 kcal', '632 kJ / 151 kcal'],
  ['Fett', '6,2 g', '2,5 g'],
  ['davon gesättigte Fettsäuren', '1,1 g', '0,4 g'],
  ['Kohlenhydrate', '62 g', '25 g'],
  ['davon Zucker', '1,0 g', '0,4 g'],
  ['Ballaststoffe', '9,8 g', '3,9 g'],
  ['Eiweiß', '13 g', '5,2 g'],
  ['Salz', '<0,01 g', '<0,01 g'],
];

describe('reading a German nutrition label', () => {
  it('takes kcal (not kJ) and the per 100 g column (not per portion)', () => {
    const r = readLabel(table(OATS));
    expect(r.values).toEqual({ kcal: 377, fat: 6.2, satFat: 1.1, carbs: 62, sugar: 1, fibre: 9.8, protein: 13, salt: 0.01 });
    expect(r.column).toBe('per 100 g');
    expect(r.plausible).toBe(true);
    expect(r.notes.join(' ')).toMatch(/less than 0.01/);
  });

  it('finds the per 100 g column when the portion column comes first', () => {
    const rows = OATS.map(([a, b, c]) => [a, c, b]);
    rows[0] = ['Nährwerte', 'pro Portion (40 g)', 'pro 100 g'];
    const r = readLabel(table(rows));
    expect(r.values).toMatchObject({ kcal: 377, fat: 6.2, carbs: 62, protein: 13 });
  });

  it('uses the first column when there is no readable heading', () => {
    const rows = OATS.slice(1);
    const r = readLabel(table(rows));
    expect(r.column).toBe('first column');
    expect(r.values).toMatchObject({ kcal: 377, protein: 13 });
  });

  it('handles kJ and kcal stacked in one cell', () => {
    const r = readLabel(
      table(
        [
          ['', '100 g'],
          ['Brennwert', '1580 kJ'],
          ['', ['377 kcal', -16]],
          ['Fett', '6,2 g'],
          ['Kohlenhydrate', '62 g'],
          ['Eiweiß', '13 g'],
        ],
        { rowH: 36 },
      ),
    );
    expect(r.values).toMatchObject({ kcal: 377, fat: 6.2, carbs: 62, protein: 13 });
  });

  it('works out kcal from kJ when only kJ is readable, and says so', () => {
    const r = readLabel(table([['Energie', '1580 kJ'], ['Fett', '6,2 g'], ['Kohlenhydrate', '62 g'], ['Eiweiß', '13 g']]));
    expect(r.values.kcal).toBe(378);
    expect(r.notes.join(' ')).toMatch(/Only kJ/);
  });

  it('reads English labels and numbers stuck to their units', () => {
    const r = readLabel(
      table([
        ['Typical values', 'per 100g'],
        ['Energy', '1580kJ/377kcal'],
        ['Fat', '6.2g'],
        ['of which saturates', '1.1g'],
        ['Carbohydrate', '62g'],
        ['of which sugars', '1.0g'],
        ['Protein', '13g'],
        ['Salt', '0.01g'],
      ]),
    );
    expect(r.values).toEqual({ kcal: 377, fat: 6.2, satFat: 1.1, carbs: 62, sugar: 1, protein: 13, salt: 0.01 });
  });

  it('copes with whole lines whose single words are unknown', () => {
    const lines: Line[] = [
      { text: 'Energie 1.580 kJ / 377 kcal', box: [0, 0, 540, 24] },
      { text: 'Fett 6,2 g', box: [0, 40, 200, 64] },
      { text: 'Kohlenhydrate 62 g', box: [0, 80, 360, 104] },
      { text: 'Eiweiß 13 g', box: [0, 120, 220, 144] },
    ];
    expect(readLabel(lines).values).toEqual({ kcal: 377, fat: 6.2, carbs: 62, protein: 13 });
  });

  it('says what it couldn’t read', () => {
    const r = readLabel(table([['Fett', '6,2 g'], ['Eiweiß', '13 g']]));
    expect(r.plausible).toBe(false);
    expect(r.notes.join(' ')).toMatch(/Couldn’t read calories, carbs/);
  });
});

describe('numbers on labels', () => {
  it('reads German and English decimals, thousands in energy, "less than" and O for 0', () => {
    expect(parseNumber('3,5')).toEqual({ value: 3.5, lessThan: false });
    expect(parseNumber('3.5g')).toEqual({ value: 3.5, lessThan: false });
    expect(parseNumber('1.580', true)).toEqual({ value: 1580, lessThan: false });
    expect(parseNumber('<0,5')).toEqual({ value: 0.5, lessThan: true });
    expect(parseNumber('O,5')).toEqual({ value: 0.5, lessThan: false });
    expect(parseNumber('g')).toBeNull();
  });
});

describe('plausibility check (§6.4)', () => {
  it('accepts values that agree', () => {
    expect(checkLabel({ kcal: 377, protein: 13, carbs: 62, fat: 6.2 })).toEqual([]);
    expect(checkLabel({ kcal: 1, protein: 0, carbs: 0, fat: 0 })).toEqual([]); // a light drink
  });

  it('flags impossible values and calories that don’t match the macros by more than 20 %', () => {
    expect(checkLabel({ kcal: 950 })[0]).toMatch(/more than any food/);
    expect(checkLabel({ kcal: 150, protein: 13, carbs: 62, fat: 6.2 })[0]).toMatch(/doesn’t match the macros \(they make about 356 kcal\)/);
    expect(checkLabel({ fat: 2, satFat: 3 })[0]).toMatch(/saturated fat is more/);
    expect(checkLabel({ carbs: 5, sugar: 9 })[0]).toMatch(/sugar is more/);
    expect(checkLabel({ protein: 60, carbs: 40, fat: 20 })[0]).toMatch(/more than 100 g/);
  });
});
