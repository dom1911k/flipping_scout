import { checkLabel } from './label';
import type { Macros, MealItem } from './food';
import { KJ_PER_KCAL } from './tuning';

/**
 * §6.2–6.4 foods: the food database, packs I scanned (Open Food Facts) and my own foods, all
 * per 100 g. Grams and millilitres only, never cups or ounces.
 */

export interface Per100 extends Macros {
  fibre?: number;
  sugar?: number;
  satFat?: number;
  salt?: number;
}

export type FoodSource = 'bls' | 'off' | 'mine';

export interface Food {
  /** "bls:C352000", "off:4001234567890", or my own. */
  id: string;
  source: FoodSource;
  name: string;
  /** The English name (food database). */
  en?: string;
  brand?: string;
  barcode?: string;
  /** Food database code. */
  code?: string;
  per100: Per100;
  /** Drinks are in ml (1 ml counted as 1 g). */
  unit?: 'g' | 'ml';
  /** What a whole pack weighs. Asked once if unknown, then remembered (§6.2). */
  packG?: number;
  /** The amount I logged last time, offered first next time. */
  lastG?: number;
  uses?: number;
  lastUsed?: number;
  favourite?: boolean;
  /** Values I corrected myself (a wrong Open Food Facts entry). */
  fixed?: boolean;
  /** What looked wrong with the values, until I check them (§6.4). */
  doubts?: string[];
  /** Read from the pack's label with the camera. */
  fromLabel?: boolean;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The numbers for an amount: kcal to 1, the rest to 0.1 g. Unknown stays unknown. */
export function forAmount(per100: Macros, g: number): Macros {
  const f = g / 100;
  const out: Macros = {};
  if (per100.kcal !== undefined) out.kcal = Math.round(per100.kcal * f);
  if (per100.protein !== undefined) out.protein = r1(per100.protein * f);
  if (per100.carbs !== undefined) out.carbs = r1(per100.carbs * f);
  if (per100.fat !== undefined) out.fat = r1(per100.fat * f);
  return out;
}

/** One weighed item for a meal, with a copy of the numbers (history never changes later). */
export function itemFor(food: Pick<Food, 'id' | 'name' | 'per100'>, g: number, prep?: 'raw' | 'cooked'): MealItem {
  const per100: Macros = { kcal: food.per100.kcal, protein: food.per100.protein, carbs: food.per100.carbs, fat: food.per100.fat };
  return { name: food.name, grams: g, foodId: food.id, per100, ...forAmount(per100, g), ...(prep ? { prep } : {}) };
}

/** An item with new grams: numbers follow if it came from a food, otherwise they scale. */
export function regram(item: MealItem, g: number): MealItem {
  if (item.per100) return { ...item, grams: g, ...forAmount(item.per100, g) };
  if (item.grams) {
    const f = g / item.grams;
    const s = (n?: number, d = 10) => (n === undefined ? undefined : Math.round(n * f * d) / d);
    return { ...item, grams: g, kcal: s(item.kcal, 1), protein: s(item.protein), carbs: s(item.carbs), fat: s(item.fat) };
  }
  return { ...item, grams: g };
}

/** "Duplicate and adjust, scale it up or down" (§6.3). */
export const scaleItems = (items: MealItem[], k: number) => items.map((i) => (i.grams ? regram(i, Math.round(i.grams * k)) : { ...i, kcal: i.kcal === undefined ? undefined : Math.round(i.kcal * k), protein: i.protein === undefined ? undefined : r1(i.protein * k) }));

/** The amounts offered first: last time, the whole pack, half of it (§6.2). */
export function amountChoices(food: Pick<Food, 'lastG' | 'packG' | 'unit'>): { label: string; g: number }[] {
  const u = food.unit ?? 'g';
  const out: { label: string; g: number }[] = [];
  if (food.lastG) out.push({ label: `Last time, ${food.lastG} ${u}`, g: food.lastG });
  if (food.packG) {
    if (food.packG !== food.lastG) out.push({ label: `Whole pack, ${food.packG} ${u}`, g: food.packG });
    const half = Math.round(food.packG / 2);
    if (half !== food.lastG) out.push({ label: `Half, ${half} ${u}`, g: half });
  }
  return out;
}

/**
 * §6.3 kitchen scale helper: I type the running total on the scale, the app works out what I
 * just added. Undefined if the new total isn't more than the last one.
 */
export const addedOnScale = (before: number, now: number) => (now > before ? Math.round((now - before) * 10) / 10 : undefined);

/** §6.3 portions of a pot: servings, or pot weight and my plate, or a share. */
export type Portion = { kind: 'servings'; servings: number } | { kind: 'plate'; potG: number; plateG: number } | { kind: 'share'; share: number };

/** The part of the whole pot that's mine. */
export function portionShare(p: Portion): number | undefined {
  if (p.kind === 'servings') return p.servings > 0 ? 1 / p.servings : undefined;
  if (p.kind === 'plate') return p.potG > 0 && p.plateG > 0 ? Math.min(1, p.plateG / p.potG) : undefined;
  return p.share > 0 && p.share <= 1 ? p.share : undefined;
}

/** The share of a meal's numbers. */
export function portionOf(n: Macros, share: number): Macros {
  const out: Macros = {};
  if (n.kcal !== undefined) out.kcal = Math.round(n.kcal * share);
  if (n.protein !== undefined) out.protein = r1(n.protein * share);
  if (n.carbs !== undefined) out.carbs = r1(n.carbs * share);
  if (n.fat !== undefined) out.fat = r1(n.fat * share);
  return out;
}

// ---- Open Food Facts (§6.4) ----

export type OffResult = { status: 'found'; food: Omit<Food, 'id'> } | { status: 'not-found' } | { status: 'no-numbers'; name?: string };

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Reads an Open Food Facts v3 product answer. Checks the values for impossible numbers. */
export function offProduct(code: string, json: unknown): OffResult {
  const j = json as { status?: string; product?: Record<string, unknown> } | null;
  const p = j?.product;
  if (!p || j?.status === 'failure') return { status: 'not-found' };
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const name = String(p.product_name_de || p.product_name || p.product_name_en || p.generic_name || '').trim();
  let kcal = num(n['energy-kcal_100g']);
  const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g']);
  if (kcal === undefined && kj !== undefined) kcal = Math.round(kj / KJ_PER_KCAL);
  const per100: Per100 = {
    kcal,
    protein: num(n.proteins_100g),
    carbs: num(n.carbohydrates_100g),
    fat: num(n.fat_100g),
    fibre: num(n.fiber_100g),
    sugar: num(n.sugars_100g),
    satFat: num(n['saturated-fat_100g']),
    salt: num(n.salt_100g),
  };
  for (const k of Object.keys(per100) as (keyof Per100)[]) if (per100[k] === undefined) delete per100[k];
  if (per100.kcal === undefined || per100.protein === undefined) return { status: 'no-numbers', name: name || undefined };
  const qty = num(p.product_quantity);
  const unitRaw = String(p.product_quantity_unit ?? (/\bml\b|\bl\b|cl\b/i.test(String(p.quantity ?? '')) ? 'ml' : 'g')).toLowerCase();
  const unit: 'g' | 'ml' = unitRaw === 'ml' ? 'ml' : 'g';
  // "Arla, Arla Foods" from the product page, ["xx:arla"] from the search.
  const brand = (Array.isArray(p.brands) ? String(p.brands[0] ?? '') : String(p.brands ?? '').split(',')[0]).replace(/^[a-z]{2}:/, '').trim();
  const doubts = checkLabel(per100);
  return {
    status: 'found',
    food: {
      source: 'off',
      name: name || (brand ? `${brand} product` : `Product ${code}`),
      brand: brand || undefined,
      barcode: code,
      per100,
      unit,
      packG: qty && qty > 0 && qty < 20_000 ? Math.round(qty) : undefined,
      doubts: doubts.length ? doubts : undefined,
    },
  };
}

/** The fields we ask Open Food Facts for: no more than needed. */
export const OFF_FIELDS = 'product_name,product_name_de,product_name_en,generic_name,brands,quantity,product_quantity,product_quantity_unit,nutriments';

/**
 * Online search answers (a separate button, §6.4), as foods to pick from. The search service
 * (search.openfoodfacts.org) answers with `hits`; the old one needs an account now.
 */
export function offSearch(json: unknown): Omit<Food, 'id'>[] {
  const j = json as { hits?: unknown[]; products?: unknown[] } | null;
  const products = (j?.hits ?? j?.products ?? []) as Record<string, unknown>[];
  const out: Omit<Food, 'id'>[] = [];
  for (const p of products) {
    const code = String(p.code ?? '').trim();
    if (!code) continue;
    const r = offProduct(code, { status: 'success', product: p });
    if (r.status === 'found') out.push(r.food);
  }
  return out;
}
