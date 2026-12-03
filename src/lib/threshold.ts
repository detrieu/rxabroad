export type ThresholdResult = 'within' | 'over';

/** Total active ingredient in mg for the trip: dose × doses a day × days. */
export function totalActiveMg(doseMg: number, dosesPerDay: number, days: number): number {
  return doseMg * dosesPerDay * days;
}

/** 'within' when totalMg <= thresholdMg, otherwise 'over'. */
export function compareToThreshold(totalMg: number, thresholdMg: number): ThresholdResult {
  return totalMg <= thresholdMg ? 'within' : 'over';
}

/** mg as grams, at most 3 decimals, trailing zeros (and a bare trailing '.') trimmed. */
export function formatGrams(mg: number): string {
  const s = (mg / 1000).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  return s === '-0' ? '0' : s;
}

/** A user-typed value as a finite number > 0, else null. Trims whitespace; '' -> null. */
export function parsePositive(value: string): number | null {
  const t = value.trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** True when a threshold is set and usable: a finite number > 0. */
export function hasThreshold(thresholdMg: number | undefined): thresholdMg is number {
  return typeof thresholdMg === 'number' && Number.isFinite(thresholdMg) && thresholdMg > 0;
}

/** The result line under the calculator. Names what the rule asks for above the limit. */
export function thresholdSentence(totalMg: number, thresholdMg: number, needs: 'permit' | 'certificate' = 'permit'): string {
  const without = needs === 'certificate' ? 'a doctor’s certificate' : 'a permit';
  return `Total for your trip: ${formatGrams(totalMg)} g. Limit without ${without}: ${formatGrams(thresholdMg)} g.`;
}
