import { EVERYDAY } from './everyday';
import { SEARCH } from './tuning';

/**
 * §6.4 food search: German and English, umlauts optional, typing errors tolerated.
 * Order: my own foods and meals, then simple everyday foods, then the rest.
 *
 * It searches everything the app knows in one list: my own foods, my saved meals, scanned
 * packs, and the food database (BLS). Type-ahead never goes online.
 */

export type SearchKind = 'mine' | 'meal' | 'off' | 'bls';
export type Prep = 'raw' | 'cooked';

export interface Searchable {
  id: string;
  kind: SearchKind;
  /** The names to match: German and English for the food database, one name otherwise. */
  names: string[];
  /** The food database's code ("C352000"). */
  code?: string;
  /** How often I logged it, for "my foods first". */
  uses?: number;
}

export interface Hit<T extends Searchable = Searchable> {
  item: T;
  score: number;
  /** "raw/dry" or "cooked", shown right in the name (§6.3). */
  prep?: Prep;
  /** The name without its "roh"/"gekocht", shared by a raw and cooked pair. */
  stem?: string;
}

/** Lower case, no accents, ä = ae = a, ö = oe = o, ü = ue = u, ß = ss. Same for query and names. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u');
}

const tokens = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

/** Edit distance with swapped neighbours counting as one, stopping early above `max`. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
  }
  return prev[b.length];
}

/** How many typing errors a word of this length may have. */
const allowed = (n: number) => (n >= SEARCH.typo2From ? 2 : n >= SEARCH.typo1From ? 1 : 0);

/** How well one typed word matches one name, 0 for not at all. */
function wordScore(q: string, words: string[]): number {
  const S = SEARCH.word;
  let best = 0;
  const typos = allowed(q.length);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    let s = 0;
    if (w === q) s = S.exact;
    else if (w.startsWith(q)) s = S.prefix + S.prefixComplete * (q.length / w.length);
    else if (q.length >= 3 && w.endsWith(q)) s = S.compoundEnd;
    else if (q.length >= 3 && w.includes(q)) s = S.inside;
    else if (typos && distance(q, w, typos) <= typos) s = S.typo;
    else if (typos && q.length >= SEARCH.typo1From + 1 && w.length > q.length && distance(q, w.slice(0, q.length), 1) <= 1) s = S.typoPrefix;
    // "Haferflocken" typed, "Hafer Flocken" stored.
    const joined = i + 1 < words.length ? w + words[i + 1] : '';
    if (joined) {
      if (joined === q) s = Math.max(s, S.joined);
      else if (q.length > w.length && joined.startsWith(q)) s = Math.max(s, S.joinedPrefix);
    }
    if (s > best) best = s;
  }
  return best;
}

/** How well a typed query matches one name: every typed word has to match something. */
function nameScore(qs: string[], words: string[]): number {
  let sum = 0;
  let matched = 0;
  for (const q of qs) {
    const s = wordScore(q, words);
    if (!s) return 0;
    sum += s;
    matched++;
  }
  // The food's own word first ("Reis poliert") beats a side word ("Milchreis mit Reis").
  const first = words[0] === qs[0] || words[0]?.startsWith(qs[0]) ? SEARCH.firstWord : 0;
  const extra = Math.min(SEARCH.extraWordsCap, Math.max(0, words.length - matched) * SEARCH.extraWord);
  return sum + first - extra;
}

/** "raw/dry" for the uncooked one, "cooked" for the boiled one. */
export function prepOf(name: string): Prep | undefined {
  if (/(^|[ ,])roh$/i.test(name.trim())) return 'raw';
  if (/(^|[ ,])gekocht$/i.test(name.trim())) return 'cooked';
  return undefined;
}

/** "Reis poliert, roh" → "Reis poliert". */
export const stemOf = (name: string) => name.trim().replace(/[ ,]*(roh|gekocht)$/i, '').trim();

interface Prepared<T extends Searchable> {
  item: T;
  words: string[][];
  prep?: Prep;
  stem?: string;
  bonus: number;
}

export interface Index<T extends Searchable = Searchable> {
  items: Prepared<T>[];
  /** Folded everyday word → codes. */
  aliases: Map<string, string[]>;
  byCode: Map<string, Prepared<T>>;
  /** Stem → the raw and the cooked one. */
  pairs: Map<string, { raw?: Prepared<T>; cooked?: Prepared<T> }>;
}

/** Prepares everything once, so typing stays instant with 7,000 foods. */
export function prepare<T extends Searchable>(list: T[]): Index<T> {
  const everyday = new Set(EVERYDAY.map((e) => e.code));
  const items = list.map((item): Prepared<T> => {
    const p: Prepared<T> = { item, words: item.names.map(tokens), bonus: 0 };
    if (item.kind === 'mine' || item.kind === 'meal') p.bonus += SEARCH.mine;
    if (item.kind === 'off') p.bonus += SEARCH.scanned;
    if (item.code && everyday.has(item.code)) p.bonus += SEARCH.everyday;
    if (item.code && /^[XY]/.test(item.code)) p.bonus -= SEARCH.dish;
    p.bonus += Math.min(item.uses ?? 0, SEARCH.usesCap) * SEARCH.perUse;
    return p;
  });
  const byCode = new Map(items.filter((p) => p.item.code).map((p) => [p.item.code!, p]));
  const byName = new Map(items.filter((p) => p.item.kind === 'bls').map((p) => [p.item.names[0].trim(), p]));
  // Only foods that come as a raw and a cooked pair get the tag: "Banane roh" needs none.
  const pairs = new Map<string, { raw?: Prepared<T>; cooked?: Prepared<T> }>();
  const rawByStem = new Map<string, Prepared<T>>();
  for (const p of items) if (p.item.kind === 'bls' && prepOf(p.item.names[0]) === 'raw') rawByStem.set(stemOf(p.item.names[0]), p);
  for (const p of items) {
    if (p.item.kind !== 'bls' || prepOf(p.item.names[0]) !== 'cooked') continue;
    const stem = stemOf(p.item.names[0]);
    // The dry one of pulses and oats has no "roh": "Linse reif" and "Linse reif, gekocht".
    const raw = rawByStem.get(stem) ?? byName.get(stem);
    if (!raw) continue;
    Object.assign(raw, { prep: 'raw', stem });
    Object.assign(p, { prep: 'cooked', stem });
    pairs.set(stem, { raw, cooked: p });
  }
  const aliases = new Map<string, string[]>();
  for (const e of EVERYDAY) for (const w of e.words) aliases.set(fold(w), [...(aliases.get(fold(w)) ?? []), e.code]);
  return { items, aliases, byCode, pairs };
}

/**
 * Ranked results for what was typed. `prefer` remembers raw or cooked per food (§6.3): the
 * remembered one comes first, its partner right after it.
 */
export function search<T extends Searchable>(index: Index<T>, query: string, opts: { limit?: number; prefer?: Record<string, Prep> } = {}): Hit<T>[] {
  const qs = tokens(query);
  if (!qs.length) return [];
  const q = qs.join(' ');
  const limit = opts.limit ?? SEARCH.limit;

  // Everyday words: "Ei" means the egg, not "Eisbergsalat".
  const boost = new Map<string, number>();
  for (const [alias, codes] of index.aliases) {
    let b = 0;
    if (alias === q) b = SEARCH.alias;
    else if (q.length >= 3 && alias.startsWith(q)) b = SEARCH.aliasPrefix;
    else if (q.length >= SEARCH.typo1From && distance(q, alias, allowed(q.length)) <= allowed(q.length)) b = SEARCH.aliasTypo;
    if (b) for (const c of codes) boost.set(c, Math.max(boost.get(c) ?? 0, b));
  }

  const scored: { p: Prepared<T>; score: number }[] = [];
  for (const p of index.items) {
    let best = 0;
    for (const w of p.words) best = Math.max(best, nameScore(qs, w));
    const b = p.item.code ? (boost.get(p.item.code) ?? 0) : 0;
    if (!best && !b) continue;
    scored.push({ p, score: best + b + p.bonus });
  }
  scored.sort((a, b) => b.score - a.score || a.p.item.names[0].length - b.p.item.names[0].length);

  // Raw and cooked side by side, the remembered one first.
  const out: Hit<T>[] = [];
  const seen = new Set<Prepared<T>>();
  const push = (p: Prepared<T>, score: number) => {
    if (seen.has(p)) return;
    seen.add(p);
    out.push({ item: p.item, score, prep: p.prep, stem: p.stem });
  };
  for (const { p, score } of scored) {
    if (out.length >= limit) break;
    if (seen.has(p)) continue;
    const pair = p.stem ? index.pairs.get(p.stem) : undefined;
    if (pair?.raw && pair.cooked) {
      const want = opts.prefer?.[p.stem!];
      const [a, b] = want === 'cooked' || (!want && p === pair.cooked) ? [pair.cooked, pair.raw] : [pair.raw, pair.cooked];
      push(a, score);
      push(b, score);
    } else push(p, score);
  }
  return out.slice(0, limit);
}
