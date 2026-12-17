import { OFF_FIELDS, offProduct, offSearch, type Food, type OffResult } from '../engine/foods';
import { OFF_LIMITS } from '../engine/tuning';
import { foodByBarcode, saveFood } from './food';
import { isNative, Rack } from './native';

/**
 * §6.4 Open Food Facts, version 3 of their API, with Rack's own User-Agent (sent from Android,
 * since a WebView can't set it). Their limits: 15 product lookups and 10 searches a minute.
 * Every scanned product is kept on the phone, so a second scan needs no internet.
 *
 * Data © Open Food Facts contributors, Open Database Licence (ODbL). Kept in its own rows
 * (source "off"), credited in the app.
 */

export const OFF_CREDIT = 'Product data from Open Food Facts (openfoodfacts.org), Open Database Licence.';

const recent: Record<'product' | 'search', number[]> = { product: [], search: [] };
function allowed(kind: 'product' | 'search') {
  const now = Date.now();
  recent[kind] = recent[kind].filter((t) => now - t < 60_000);
  if (recent[kind].length >= OFF_LIMITS[kind]) return false;
  recent[kind].push(now);
  return true;
}

async function get(url: string): Promise<{ status: number; json: unknown }> {
  if (isNative) {
    const r = await Rack.httpGet({ url });
    let json: unknown = null;
    try {
      json = JSON.parse(r.text);
    } catch {
      /* not JSON: an error page */
    }
    return { status: r.status, json };
  }
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  return { status: r.status, json: await r.json().catch(() => null) };
}

export type Lookup = OffResult | { status: 'offline' } | { status: 'busy' };

/** A barcode: from the phone first (scanned before, or read from a label), then online. */
export async function lookupBarcode(code: string): Promise<{ food?: Food; result: Lookup['status']; name?: string }> {
  const known = (await foodByBarcode(code)).sort((a, b) => (b.fixed || b.source === 'mine' ? 1 : 0) - (a.fixed || a.source === 'mine' ? 1 : 0))[0];
  if (known) return { food: known, result: 'found' };
  if (!allowed('product')) return { result: 'busy' };
  let r: Lookup;
  try {
    const { json } = await get(`https://world.openfoodfacts.org/api/v3/product/${encodeURIComponent(code)}?fields=${OFF_FIELDS}`);
    r = offProduct(code, json);
  } catch {
    r = { status: 'offline' };
  }
  if (r.status !== 'found') return { result: r.status, name: r.status === 'no-numbers' ? r.name : undefined };
  const food: Food = { ...r.food, id: `off:${code}` };
  await saveFood(food);
  return { food, result: 'found' };
}

/** The separate "Search online" button: never while typing (§6.4). */
export async function searchOnline(q: string): Promise<{ foods: Food[]; result: 'ok' | 'offline' | 'busy' }> {
  if (!allowed('search')) return { foods: [], result: 'busy' };
  try {
    const { json } = await get(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=20&fields=code,${OFF_FIELDS}`);
    return { foods: offSearch(json).map((f) => ({ ...f, id: `off:${f.barcode}` })), result: 'ok' };
  } catch {
    return { foods: [], result: 'offline' };
  }
}
