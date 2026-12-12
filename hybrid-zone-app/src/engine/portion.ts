// Changing a portion: "3 fries" becomes "4 fries", "1 bowl" becomes "1.5 bowl", and the
// calories and macros follow by the same factor.
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const WEIGHT_UNIT = /^(g|gram|grams|ml|oz)\b/i;

export const MIN_FACTOR = 0.1;
export const MAX_FACTOR = 20;

// "3 fries" → { count: 3, rest: 'fries' }; text with no number ("a handful") → null.
export function parseCount(amount: string): { count: number; rest: string } | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)?\s*([½¼¾⅓⅔])?\s*(.*)$/.exec(amount);
  if (!m || (!m[1] && !m[2])) return null;
  const count = (m[1] ? parseFloat(m[1].replace(',', '.')) : 0) + (m[2] ? FRACTIONS[m[2]] : 0);
  return count > 0 ? { count, rest: m[3].trim() } : null;
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

// The amount text for a portion scaled by `factor`.
export function scaledAmount(amount: string, factor: number): string {
  const p = parseCount(amount);
  if (!p) return factor === 1 ? amount : `${fmt(factor)}× ${amount}`;
  const weight = WEIGHT_UNIT.test(p.rest);
  const n = weight ? Math.round(p.count * factor) : p.count * factor;
  return `${fmt(n)}${p.rest ? ` ${p.rest}` : ''}`;
}

const clamp = (f: number) => Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, f));

// The factor after one tap of + (dir 1) or − (dir -1): a whole piece at a time for counts
// ("3 fries" → 4), half a piece under two, a tenth for weights, a quarter for plain text.
export function stepFactor(amount: string, factor: number, dir: 1 | -1): number {
  const p = parseCount(amount);
  if (!p) return clamp(Math.round((factor + dir * 0.25) * 4) / 4);
  const count = p.count * factor;
  const weight = WEIGHT_UNIT.test(p.rest);
  const step = weight ? Math.max(5, Math.round((count * 0.1) / 5) * 5) : count >= 2 ? 1 : 0.5;
  const next = Math.max(weight ? step : 0.5, Math.round((count + dir * step) * 4) / 4);
  return clamp(next / p.count);
}
