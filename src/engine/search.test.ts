import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { distance, fold, prepare, prepOf, search, stemOf, type Searchable } from './search';

/**
 * The real names of all 7,140 foods in BLS 4.0 (code, German, English), from the official code
 * list (Max Rubner-Institut, CC BY 4.0). Names only: the nutrients come from the file you import.
 */
const BLS: Searchable[] = gunzipSync(readFileSync(new URL('./__fixtures__/bls-names.tsv.gz', import.meta.url)))
  .toString('utf8')
  .trim()
  .split('\n')
  .map((line) => {
    const [code, de, en] = line.split('\t');
    return { id: `bls:${code}`, kind: 'bls' as const, code, names: [de, en] };
  });
const index = prepare(BLS);
const top = (q: string, n = 3) => search(index, q, { limit: n }).map((h) => h.item.code);

/**
 * §6.4: "a test list of 40 everyday words in German and English; the obvious food must be in
 * the top 3 for each." Each word lists the foods that count as obvious.
 */
export const FORTY: [string, string[]][] = [
  ['Reis', ['C352000', 'C352032']],
  ['rice', ['C352000', 'C352032']],
  ['Ei', ['E111100', 'E111132']],
  ['egg', ['E111100', 'E111132']],
  ['Banane', ['F503100']],
  ['banana', ['F503100']],
  ['Skyr', ['M710100']],
  ['Haferflocken', ['C133000']],
  ['oats', ['C133000']],
  ['Hähnchenbrust', ['V416100', 'V416132']],
  ['chicken breast', ['V416100', 'V416132']],
  ['Lachs', ['T410100']],
  ['salmon', ['T410100']],
  ['Nudeln', ['E401000', 'E401032']],
  ['pasta', ['E401000', 'E401032']],
  ['Kartoffel', ['K110100', 'K110132']],
  ['potato', ['K110100', 'K110132']],
  ['Milch', ['M111300', 'M111200']],
  ['milk', ['M111300', 'M111200']],
  ['Joghurt', ['M141300', 'M141200']],
  ['yogurt', ['M141300', 'M141200']],
  ['Apfel', ['F110100']],
  ['apple', ['F110100']],
  ['Brot', ['B251000', 'B101000']],
  ['bread', ['B251000', 'B101000']],
  ['Thunfisch', ['T121902']],
  ['tuna', ['T121902']],
  ['Tofu', ['H861000']],
  ['Hackfleisch', ['U010100']],
  ['Quark', ['M713100']],
  ['Butter', ['Q630000']],
  ['Kaffee', ['N410100']],
  ['coffee', ['N410100']],
  ['Brokkoli', ['G312100', 'G312132']],
  ['Tomate', ['G561100']],
  ['cucumber', ['G520100']],
  ['Erdnussbutter', ['H880200']],
  ['olive oil', ['Q120000']],
  ['Linsen', ['H725100', 'H730132']],
  ['Mozzarella', ['M032100']],
];

describe('the 40 everyday words (§6.4)', () => {
  it('has 40 words', () => expect(FORTY).toHaveLength(40));
  it.each(FORTY)('%s: the obvious food is in the top 3', (word, want) => {
    expect(top(word).some((c) => want.includes(c!))).toBe(true);
  });
});

describe('umlauts optional, typing errors tolerated', () => {
  it.each([
    ['Hahnchenbrust', 'V416100'],
    ['Haehnchenbrust', 'V416100'],
    ['Huhnerei', 'E111100'],
    ['Möhre', 'G620100'],
    ['Mohre', 'G620100'],
    ['Brokoli', 'G312100'],
    ['Bananne', 'F503100'],
    ['Haferflocke', 'C133000'],
    ['Thunfish', 'T121902'],
    ['Mozarella', 'M032100'],
    ['Kartofel', 'K110100'],
    ['Joghurt 1,5', 'M141200'],
    ['Vollkornbrot', 'B101000'],
  ])('%s', (word, want) => expect(top(word)).toContain(want));

  it('half-typed words already find the food', () => {
    expect(top('haferf')).toContain('C133000');
    expect(top('banan')).toContain('F503100');
    expect(top('chick')).toContain('V416100');
  });

  it('distance counts swapped letters as one error', () => {
    expect(distance('reis', 'ries', 2)).toBe(1);
    expect(distance('banane', 'banana', 2)).toBe(1);
    expect(distance('kartoffel', 'kartofel', 2)).toBe(1);
  });

  it('folding treats ä, ae and a the same', () => {
    expect(fold('Hähnchen')).toBe(fold('Haehnchen'));
    expect(fold('Grieß')).toBe('griess');
  });
});

describe('raw or cooked (§6.3)', () => {
  it('reads the preparation from the name', () => {
    expect(prepOf('Reis poliert, roh')).toBe('raw');
    expect(prepOf('Reis poliert, gekocht')).toBe('cooked');
    expect(prepOf('Hühnerei gekocht')).toBe('cooked');
    expect(prepOf('Reis poliert, gekocht, gebraten ohne Fett (Pfanne)')).toBeUndefined();
    expect(stemOf('Hühnerei roh')).toBe('Hühnerei');
  });

  it('rice, pasta, pulses, meat, fish and potatoes show raw/dry and cooked side by side', () => {
    for (const [word, raw, cooked] of [
      ['Reis', 'C352000', 'C352032'],
      ['Nudeln', 'E401000', 'E401032'],
      ['Linsen', 'H725100', 'H730132'],
      ['chicken breast', 'V416100', 'V416132'],
      ['Kartoffel', 'K110100', 'K110132'],
    ]) {
      const hits = search(index, word, { limit: 6 });
      const i = hits.findIndex((h) => h.item.code === raw);
      const j = hits.findIndex((h) => h.item.code === cooked);
      expect(i, word).toBeGreaterThanOrEqual(0);
      expect(Math.abs(i - j), word).toBe(1);
      expect(hits[i].prep).toBe('raw');
      expect(hits[j].prep).toBe('cooked');
    }
  });

  it('the remembered choice comes first', () => {
    const stem = 'Reis poliert';
    expect(search(index, 'Reis', { prefer: { [stem]: 'cooked' } })[0].item.code).toBe('C352032');
    expect(search(index, 'Reis', { prefer: { [stem]: 'raw' } })[0].item.code).toBe('C352000');
  });
});

describe('order: my own foods and meals, then everyday foods, then the rest', () => {
  it('my own food comes before the database', () => {
    const mine: Searchable = { id: 'mine1', kind: 'mine', names: ['Reis vom Asiamarkt'] };
    const meal: Searchable = { id: 'meal1', kind: 'meal', names: ['Lachs-Reis'] };
    const ix = prepare([...BLS, mine, meal]);
    const ids = search(ix, 'reis', { limit: 4 }).map((h) => h.item.id);
    expect(ids.slice(0, 2)).toContain('mine1');
  });

  it('a food I log often climbs', () => {
    const ix = prepare(BLS.map((b) => (b.code === 'M111200' ? { ...b, uses: 10 } : b)));
    expect(search(ix, 'Milch')[0].item.code).toBe('M111200');
  });

  it('nothing for nothing', () => {
    expect(search(index, '  ')).toEqual([]);
    expect(search(index, 'xqzjv')).toEqual([]);
  });

  it('is fast enough for type-ahead', () => {
    const t0 = performance.now();
    for (const w of ['r', 're', 'rei', 'reis', 'reis g', 'reis ge']) search(index, w);
    expect((performance.now() - t0) / 6).toBeLessThan(60);
  });
});

describe('the cooking templates (§6.3)', () => {
  it('every ingredient code exists in BLS 4.0', async () => {
    const { TEMPLATES } = await import('./templates');
    const { EVERYDAY } = await import('./everyday');
    const codes = new Set(BLS.map((b) => b.code));
    for (const t of TEMPLATES) for (const i of t.items) if (i.code) expect(codes.has(i.code), `${t.name}: ${i.name}`).toBe(true);
    for (const e of EVERYDAY) expect(codes.has(e.code), e.code).toBe(true);
  });
});
