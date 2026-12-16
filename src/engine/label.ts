import { KCAL_PER_G, KJ_PER_KCAL, LABEL_KCAL_MISMATCH, LABEL_KCAL_MISMATCH_MIN_KCAL, LABEL_MAX_KCAL_PER_100G } from './tuning';

/**
 * Reads the numbers off a photographed nutrition table (§6.4). The phone's text recognition
 * gives us words with their position on the photo; this turns them into calories, protein,
 * carbs and fat per 100 g.
 *
 * German labels are the main case, so:
 * - energy is printed as kJ and kcal ("1580 kJ / 377 kcal", or stacked): take kcal;
 * - there may be a "per 100 g" and a "per portion" column: take per 100 g (EU law makes that
 *   column compulsory, and it comes first when there's no heading we can find);
 * - decimals use a comma ("3,5 g"), and "<0,5 g" means "less than 0.5".
 */

export type Box = [number, number, number, number]; // left, top, right, bottom
export interface Word {
  text: string;
  box: Box;
}
/** A line as the phone recognised it, with its single words when known. */
export interface Line extends Word {
  elements?: Word[];
}

export type Nutrient = 'kcal' | 'fat' | 'satFat' | 'carbs' | 'sugar' | 'fibre' | 'protein' | 'salt';

export interface LabelReading {
  /** Per 100 g (or 100 ml). Missing = not found on the photo. */
  values: Partial<Record<Nutrient, number>>;
  /** Which column the numbers came from. */
  column: 'per 100 g' | 'first column';
  /** Plain-English notes: what was guessed or looks wrong. */
  notes: string[];
  /** Calories, protein, carbs and fat were all found and they agree with each other. */
  plausible: boolean;
}

const LABELS: [Nutrient | 'energy', RegExp][] = [
  // Order matters: "davon gesättigte Fettsäuren" also contains "Fett", "davon Zucker" isn't carbs.
  ['satFat', /ges[aä]ttigt|saturate/i],
  ['sugar', /zucker|sugar/i],
  ['fibre', /ballaststoff|fib(re|er)/i],
  ['protein', /eiwei|protein/i],
  ['salt', /\bsalz|\bsalt\b/i],
  ['carbs', /kohlenhydrat|carbohydrate/i],
  // "Fett" but not "Fettsäuren".
  ['fat', /^fett(?!s)|\sfett(?!s)|\bfat\b/i],
  ['energy', /energie|brennwert|energy/i],
];

const PER_100 = /\b100\s*(g|m[l1]|gr)\b/i;
const NUMBER = /(<|&lt;|unter|less than)?\s*(\d{1,4}(?:[.,]\d{1,3})?)/i;

const cx = (b: Box) => (b[0] + b[2]) / 2;
const cy = (b: Box) => (b[1] + b[3]) / 2;
const h = (b: Box) => b[3] - b[1];

/** "3,5" → 3.5, "1.580" (thousands) → 1580 when `energy`, "<0,5" → 0.5. */
export function parseNumber(s: string, energy = false): { value: number; lessThan: boolean } | null {
  const fixed = s.replace(/[oO](?=[\d,.])|(?<=[\d,.])[oO]/g, '0'); // OCR reads 0 as O
  const m = NUMBER.exec(fixed);
  if (!m) return null;
  let t = m[2];
  if (energy && /^\d{1,3}[.,]\d{3}$/.test(t)) t = t.replace(/[.,]/, '');
  const value = Number(t.replace(',', '.'));
  if (!Number.isFinite(value)) return null;
  return { value, lessThan: !!m[1] };
}

function nutrientOf(text: string): Nutrient | 'energy' | null {
  for (const [k, re] of LABELS) if (re.test(text)) return k;
  return null;
}

interface Num {
  value: number;
  lessThan: boolean;
  unit: 'kcal' | 'kj' | 'g' | '';
  box: Box;
}

/** Every number on the photo with the unit written right after it (same word or the next). */
function numbersIn(words: Word[]): Num[] {
  const out: Num[] = [];
  words.forEach((w, i) => {
    if (!/\d/.test(w.text)) return;
    // A word may hold several numbers: "1580kJ/377kcal".
    const parts = w.text.split(/\/|\|/);
    parts.forEach((p) => {
      const next = (words[i + 1]?.text ?? '').toLowerCase();
      const tail = (p.replace(/^[^a-z]*\d[\d.,]*\s*/i, '') || (parts.length === 1 ? next : '')).toLowerCase();
      const unit = /^kcal/.test(tail) ? 'kcal' : /^kj/.test(tail) ? 'kj' : /^(g|mg|ml)\b/.test(tail) ? 'g' : '';
      const n = parseNumber(p, unit === 'kcal' || unit === 'kj');
      if (n) out.push({ ...n, unit, box: w.box });
    });
  });
  return out;
}

/**
 * Where the "per 100 g" heading is across the photo, if we can see it: the x of its "100".
 * "Portion (30 g)" and "100 g = 1 Riegel" style headings don't count.
 */
function per100Column(lines: Line[]): number | null {
  for (const l of lines) {
    if (!PER_100.test(l.text)) continue;
    const els = l.elements?.length ? l.elements : [l];
    for (let i = 0; i < els.length; i++) {
      const t = els[i].text;
      const withUnit = /^100\s*(g|m[l1]|gr)\b/i.test(t) || (/^100$/.test(t) && /^(g|m[l1]|gr)\b/i.test(els[i + 1]?.text ?? ''));
      const before = els.slice(Math.max(0, i - 2), i).map((e) => e.text).join(' ');
      if (withUnit && !/portion|serving|\(\s*$/i.test(before)) {
        if (els.length === 1) {
          // Only the whole line's box: estimate where "100" sits inside it.
          const at = l.text.search(/100\s*(g|m[l1]|gr)/i) + 1.5;
          return l.box[0] + ((l.box[2] - l.box[0]) * at) / Math.max(l.text.length, 1);
        }
        return cx(els[i].box);
      }
    }
  }
  return null;
}

/** Reads a label from the lines the phone recognised. */
export function readLabel(lines: Line[]): LabelReading {
  const notes: string[] = [];
  const values: LabelReading['values'] = {};
  const words = wordsOf(lines);
  const nums = numbersIn(words);
  const colX = per100Column(lines);

  const rows = words
    .map((w) => ({ w, k: nutrientOf(w.text) }))
    .filter((r): r is { w: Word; k: Nutrient | 'energy' } => r.k !== null && !/\d{2,}/.test(r.w.text.replace(/\d+\s*(g|ml)\b/i, '')));

  for (const { w, k } of rows) {
    if (k === 'energy' ? values.kcal !== undefined : values[k] !== undefined) continue;
    const rowH = Math.max(h(w.box), 1);
    // Numbers on the same line, to the right of the name. Energy may be stacked over two lines.
    const reach = k === 'energy' ? 2.6 : 0.7;
    const inRow = nums.filter((n) => n.box[0] > w.box[0] && Math.abs(cy(n.box) - cy(w.box)) <= rowH * reach && (k !== 'energy' || cy(n.box) >= w.box[1] - rowH * 0.5));
    const pick = (cands: Num[]) => {
      if (!cands.length) return undefined;
      if (colX !== null) return [...cands].sort((a, b) => Math.abs(cx(a.box) - colX) - Math.abs(cx(b.box) - colX))[0];
      return [...cands].sort((a, b) => a.box[0] - b.box[0] || a.box[1] - b.box[1])[0];
    };
    if (k === 'energy') {
      const kcal = pick(inRow.filter((n) => n.unit === 'kcal'));
      if (kcal) values.kcal = kcal.value;
      else {
        const kj = pick(inRow.filter((n) => n.unit === 'kj'));
        if (kj) {
          values.kcal = Math.round(kj.value / KJ_PER_KCAL);
          notes.push('Only kJ was readable, so kcal was worked out from it.');
        }
      }
      continue;
    }
    const n = pick(inRow.filter((x) => x.unit !== 'kcal' && x.unit !== 'kj'));
    if (!n) continue;
    values[k] = n.value;
    if (n.lessThan) notes.push(`${NAMES[k]} is printed as “less than ${n.value}”, so ${n.value} is used.`);
  }

  // No "Energie" word found but a lone "377 kcal" somewhere: use it.
  if (values.kcal === undefined) {
    const lone = nums.filter((n) => n.unit === 'kcal');
    if (lone.length) {
      values.kcal = (colX !== null ? lone.sort((a, b) => Math.abs(cx(a.box) - colX) - Math.abs(cx(b.box) - colX)) : lone)[0].value;
    }
  }

  notes.push(...checkLabel(values));
  const complete = (['kcal', 'protein', 'carbs', 'fat'] as const).every((x) => values[x] !== undefined);
  const missing = (['kcal', 'protein', 'carbs', 'fat'] as const).filter((x) => values[x] === undefined);
  if (missing.length) notes.push(`Couldn’t read ${missing.map((x) => NAMES[x].toLowerCase()).join(', ')}. Type ${missing.length > 1 ? 'them' : 'it'} in, or try another photo.`);
  return {
    values,
    column: colX !== null ? 'per 100 g' : 'first column',
    notes,
    plausible: complete && !notes.some((x) => x.startsWith('Check:')),
  };
}

export const NAMES: Record<Nutrient, string> = {
  kcal: 'Calories',
  fat: 'Fat',
  satFat: 'Saturated fat',
  carbs: 'Carbs',
  sugar: 'Sugar',
  fibre: 'Fibre',
  protein: 'Protein',
  salt: 'Salt',
};

/**
 * The plausibility check (§6.4): impossible values, and calories that don't match the macros.
 * Every problem starts with "Check:" and says what looks wrong.
 */
export function checkLabel(v: Partial<Record<Nutrient, number>>): string[] {
  const out: string[] = [];
  if (v.kcal !== undefined && v.kcal > LABEL_MAX_KCAL_PER_100G) out.push(`Check: ${v.kcal} kcal per 100 g is more than any food has.`);
  if (v.protein !== undefined && v.carbs !== undefined && v.fat !== undefined) {
    if (v.protein + v.carbs + v.fat > 100) out.push('Check: protein, carbs and fat add up to more than 100 g.');
    if (v.kcal !== undefined) {
      const est = v.protein * KCAL_PER_G.protein + v.carbs * KCAL_PER_G.carbs + v.fat * KCAL_PER_G.fat;
      const diff = Math.abs(v.kcal - est);
      if (diff > Math.max(LABEL_KCAL_MISMATCH * Math.max(v.kcal, est), LABEL_KCAL_MISMATCH_MIN_KCAL)) {
        out.push(`Check: ${v.kcal} kcal doesn’t match the macros (they make about ${Math.round(est)} kcal).`);
      }
    }
  }
  if (v.satFat !== undefined && v.fat !== undefined && v.satFat > v.fat) out.push('Check: saturated fat is more than total fat.');
  if (v.sugar !== undefined && v.carbs !== undefined && v.sugar > v.carbs) out.push('Check: sugar is more than total carbs.');
  return out;
}

/**
 * The recognised lines as single words with positions. A line without its words gets them
 * by splitting at spaces, with positions estimated from where each word sits in the text.
 */
export function wordsOf(lines: Line[]): Word[] {
  return lines.flatMap((l) => {
    if (l.elements?.length) return l.elements;
    const [x0, y0, x1, y1] = l.box;
    const per = (x1 - x0) / Math.max(l.text.length, 1);
    const out: Word[] = [];
    for (const m of l.text.matchAll(/\S+/g)) {
      const start = m.index ?? 0;
      out.push({ text: m[0], box: [x0 + start * per, y0, x0 + (start + m[0].length) * per, y1] });
    }
    return out;
  });
}
