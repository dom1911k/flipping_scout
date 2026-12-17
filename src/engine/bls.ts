/**
 * §6.4 the food database: Bundeslebensmittelschlüssel (BLS) 4.0 from the Max Rubner-Institut.
 *
 * Licence: Creative Commons Attribution 4.0 (CC BY 4.0), so the Max Rubner-Institut is named
 * wherever the data shows up (the search sheet and Settings, Food data).
 *
 * The main file can only be downloaded by hand (the site checks for a browser first), so
 * Rack reads it on the phone: you pick BLS_4_0_Daten_2025_DE.xlsx once, and these functions
 * pick out the few columns we keep. Per 100 g edible part.
 *
 * The file's layout (from its documentation): columns A–C are code, German name, English
 * name; then three columns per nutrient: the value, where it comes from, and a reference.
 * Nutrient headers look like "ENERCC Energie (Kilokalorien) [kcal/100g]". Decimal comma.
 * "-" is a missing value (not zero), "TR" means traces, "<LOQ"/"<LOD" below the detection limit.
 */

export const BLS_CREDIT = 'Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0. Licence CC BY 4.0.';
export const BLS_DOI = 'https://doi.org/10.25826/Data20251217-134202-0';

/** What we keep per food, in this order (§6.4). */
export const BLS_FIELDS = ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'sugar', 'satFat', 'salt'] as const;
export type BlsField = (typeof BLS_FIELDS)[number];

/** The nutrient codes the file uses for them. */
const CODES: Record<BlsField, string> = {
  kcal: 'ENERCC',
  protein: 'PROT625',
  carbs: 'CHO',
  fat: 'FAT',
  fibre: 'FIBT',
  sugar: 'SUGAR',
  satFat: 'FASAT',
  salt: 'NACL',
};

/** [code, German name, English name, kcal, protein, carbs, fat, fibre, sugar, saturated fat, salt]. null = not known. */
export type BlsRow = [string, string, string, ...(number | null)[]];

export interface BlsColumns {
  code: number;
  de: number;
  en: number;
  fields: Record<BlsField, number>;
}

/** Finds our columns in a header row, or undefined if this isn't the header. */
export function blsColumns(header: string[]): BlsColumns | undefined {
  const h = header.map((c) => (c ?? '').trim());
  const find = (re: RegExp) => h.findIndex((c) => re.test(c));
  const fields = {} as Record<BlsField, number>;
  for (const f of BLS_FIELDS) {
    // The value column: "PROT625 Protein …", not "PROT625 Datenherkunft" or "PROT625 Referenz".
    fields[f] = h.findIndex((c) => c.startsWith(`${CODES[f]} `) && !/datenherkunft|referenz/i.test(c));
  }
  if (fields.kcal < 0 || fields.protein < 0) return undefined;
  const code = find(/^bls[ _-]?code$/i);
  const de = find(/lebensmittelbezeichnung/i);
  const en = find(/^food[ _-]?name$/i);
  return { code: code < 0 ? 0 : code, de: de < 0 ? 1 : de, en: en < 0 ? 2 : en, fields };
}

/** "5,3" → 5.3, "TR" and "<LOQ" → 0 (traces), "-" or empty → null (unknown, never 0). */
export function blsValue(s: string | undefined): number | null {
  const t = (s ?? '').trim();
  if (!t || t === '-') return null;
  if (/^(tr|<\s*lo[qd])/i.test(t)) return 0;
  const n = Number(t.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** One food from a data row, or undefined for rows without a code, a name or calories. */
export function blsRow(cells: string[], c: BlsColumns): BlsRow | undefined {
  const code = (cells[c.code] ?? '').trim();
  const de = (cells[c.de] ?? '').trim();
  if (!/^[A-Z][0-9A-Z]{6}$/.test(code) || !de) return undefined;
  const values = BLS_FIELDS.map((f) => {
    const v = blsValue(cells[c.fields[f]]);
    return v === null ? null : Math.round(v * 100) / 100;
  });
  if (values[0] === null) return undefined;
  return [code, de, (cells[c.en] ?? '').trim(), ...values];
}

/** The nutrients of a row, by name. */
export function blsNutrients(r: BlsRow): Partial<Record<BlsField, number>> {
  const out: Partial<Record<BlsField, number>> = {};
  BLS_FIELDS.forEach((f, i) => {
    const v = r[3 + i];
    if (typeof v === 'number') out[f] = v;
  });
  return out;
}

/** At least this many foods, or the picked file isn't the BLS main file. */
export const BLS_MIN_FOODS = 5000;
