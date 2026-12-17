/**
 * §10.4: number fields accept comma and dot (82,5 and 82.5). Undefined for anything that isn't
 * a number, so an empty field stays "unknown", never 0.
 */
export function parseNum(text: string): number | undefined {
  const t = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!t || !/^-?\d*\.?\d*$/.test(t) || t === '.' || t === '-') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** "82.5", "1,330" … numbers as the app shows them: dot for decimals, thin grouping for thousands. */
export function fmtNum(n: number, decimals = 0): string {
  return n.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: decimals });
}

/** Kilos: up to two decimals, no trailing zeros ("52.5", "1.25", "80"). */
export const fmtKg = (n: number) => String(Math.round(n * 100) / 100);

/** Body weight: always one decimal, "85.4". */
export const fmtWeight = (n: number) => n.toFixed(1);
