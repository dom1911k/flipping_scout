import { describe, expect, it } from 'vitest';
import { mealNumbers } from './food';
import { addedOnScale, amountChoices, forAmount, itemFor, offProduct, offSearch, portionOf, portionShare, regram, scaleItems } from './foods';

const rice = { id: 'bls:C352000', name: 'Reis poliert, roh', per100: { kcal: 347, protein: 6.8, carbs: 77.8, fat: 0.6 } };

describe('amounts (§6.2, §6.3)', () => {
  it('numbers for grams: kcal to 1, the rest to 0.1 g', () => {
    expect(forAmount(rice.per100, 80)).toEqual({ kcal: 278, protein: 5.4, carbs: 62.2, fat: 0.5 });
  });

  it('unknown stays unknown, never 0', () => {
    expect(forAmount({ kcal: 100 }, 50)).toEqual({ kcal: 50 });
  });

  it('an item keeps a copy of the numbers per 100 g, so changing the grams recomputes it', () => {
    const it80 = itemFor(rice, 80, 'raw');
    expect(it80).toMatchObject({ name: 'Reis poliert, roh', grams: 80, kcal: 278, prep: 'raw', foodId: 'bls:C352000' });
    expect(regram(it80, 100)).toMatchObject({ grams: 100, kcal: 347, protein: 6.8 });
  });

  it('typed items with grams scale with them', () => {
    expect(regram({ name: 'Kimchi', grams: 100, kcal: 20, protein: 1.5 }, 50)).toMatchObject({ grams: 50, kcal: 10, protein: 0.8 });
  });

  it('scaling a meal up or down', () => {
    const items = [itemFor(rice, 200), { name: 'Sauce', kcal: 100, protein: 2 }];
    const double = scaleItems(items, 2);
    expect(double[0].grams).toBe(400);
    expect(double[1].kcal).toBe(200);
    expect(mealNumbers(double).kcal).toBe(Math.round(694 * 2 + 200));
  });

  it('offers last time first, then whole pack and half', () => {
    expect(amountChoices({ lastG: 250, packG: 400 }).map((c) => c.label)).toEqual(['Last time, 250 g', 'Whole pack, 400 g', 'Half, 200 g']);
    expect(amountChoices({ lastG: 400, packG: 400 }).map((c) => c.g)).toEqual([400, 200]);
    expect(amountChoices({ packG: 330, unit: 'ml' })[0].label).toBe('Whole pack, 330 ml');
    expect(amountChoices({})).toEqual([]);
  });

  it('kitchen scale: the running total minus the last one', () => {
    expect(addedOnScale(350, 512)).toBe(162);
    expect(addedOnScale(512, 500)).toBeUndefined();
  });
});

describe('portions of a pot (§6.3)', () => {
  it('servings, pot and plate, or a share', () => {
    expect(portionShare({ kind: 'servings', servings: 3 })).toBeCloseTo(1 / 3);
    expect(portionShare({ kind: 'plate', potG: 1500, plateG: 450 })).toBeCloseTo(0.3);
    expect(portionShare({ kind: 'share', share: 0.4 })).toBe(0.4);
    expect(portionShare({ kind: 'plate', potG: 0, plateG: 450 })).toBeUndefined();
    expect(portionShare({ kind: 'plate', potG: 400, plateG: 450 })).toBe(1);
  });

  it('my portion of the numbers', () => {
    expect(portionOf({ kcal: 2400, protein: 150, carbs: 200, fat: 90 }, 0.4)).toEqual({ kcal: 960, protein: 60, carbs: 80, fat: 36 });
  });
});

describe('Open Food Facts (§6.4)', () => {
  const answer = (product: Record<string, unknown>) => ({ status: 'success', product });

  it('reads a product: name, brand, pack size, per 100 g', () => {
    const r = offProduct('4000417025005', answer({
      product_name: 'Skyr Natur',
      brands: 'Arla, Arla Foods',
      product_quantity: '450',
      product_quantity_unit: 'g',
      nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2, salt_100g: 0.1 },
    }));
    expect(r.status).toBe('found');
    if (r.status !== 'found') return;
    expect(r.food).toMatchObject({ source: 'off', name: 'Skyr Natur', brand: 'Arla', barcode: '4000417025005', packG: 450, unit: 'g', per100: { kcal: 63, protein: 11 } });
    expect(r.food.doubts).toBeUndefined();
  });

  it('takes kcal, and only works it out from kJ when kcal is missing', () => {
    const r = offProduct('1', answer({ product_name: 'X', nutriments: { 'energy-kj_100g': 1046, proteins_100g: 10, carbohydrates_100g: 30, fat_100g: 5 } }));
    expect(r.status === 'found' && r.food.per100.kcal).toBe(250);
  });

  it('flags impossible values: kcal not matching the macros by over 20 %, or over 900 kcal per 100 g', () => {
    const wrong = offProduct('2', answer({ product_name: 'Muesli', nutriments: { 'energy-kcal_100g': 1550, proteins_100g: 10, carbohydrates_100g: 60, fat_100g: 8 } }));
    expect(wrong.status === 'found' && wrong.food.doubts?.length).toBe(2);
    const mismatch = offProduct('3', answer({ product_name: 'Bar', nutriments: { 'energy-kcal_100g': 200, proteins_100g: 20, carbohydrates_100g: 40, fat_100g: 20 } }));
    expect(mismatch.status === 'found' && mismatch.food.doubts?.[0]).toMatch(/doesn’t match/);
  });

  it('not found, or found without numbers: the next step is the label', () => {
    expect(offProduct('4', { status: 'failure', result: { id: 'product_not_found' } }).status).toBe('not-found');
    expect(offProduct('5', null).status).toBe('not-found');
    expect(offProduct('6', answer({ product_name: 'Tea', nutriments: {} }))).toEqual({ status: 'no-numbers', name: 'Tea' });
  });

  it('drinks are in ml', () => {
    const r = offProduct('7', answer({ product_name: 'Cola', quantity: '330 ml', nutriments: { 'energy-kcal_100g': 42, proteins_100g: 0, carbohydrates_100g: 10.6, fat_100g: 0 } }));
    expect(r.status === 'found' && r.food.unit).toBe('ml');
  });

  it('reads the search service’s answer (brands as a list)', () => {
    const list = offSearch({ hits: [{ code: '5400119538442', brands: ['xx:DELHAIZE'], product_quantity: 500.0, product_quantity_unit: 'g', product_name: 'SKYR', nutriments: { 'energy-kcal_100g': 62, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.5 } }] });
    expect(list[0]).toMatchObject({ name: 'SKYR', brand: 'DELHAIZE', packG: 500, barcode: '5400119538442' });
  });

  it('online search keeps only products with numbers', () => {
    const list = offSearch({ products: [{ code: '1', product_name: 'A', nutriments: { 'energy-kcal_100g': 100, proteins_100g: 5 } }, { code: '2', product_name: 'B', nutriments: {} }, { product_name: 'no code' }] });
    expect(list.map((f) => f.name)).toEqual(['A']);
  });
});
