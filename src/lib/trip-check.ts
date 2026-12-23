import type { CarryKind, CarryRuleResult, Rule } from '@/data/carry-rules';
import { formatDate } from './dates';

export type Trip = { depart: string | null; days: number | null };
export type TripCheck = { applyBy?: string; overMax?: { maxDays: number } };

const pad = (n: number, width: number) => String(n).padStart(width, '0');

/** The last day to apply for a permit: `applyDaysBefore` days before departure. UTC arithmetic keeps it from shifting a day. */
export function applyBy(depart: string, applyDaysBefore: number): string {
  const [y, m, d] = depart.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d - applyDaysBefore));
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

export function overMaxDays(days: number, maxDays: number): boolean {
  return days > maxDays;
}

export function tripCheck(rule: Rule | undefined, kind: CarryKind, trip: Trip): TripCheck {
  if (kind === 'none' || !rule) return {};
  const out: TripCheck = {};
  if (rule.applyDaysBefore !== undefined && trip.depart) out.applyBy = applyBy(trip.depart, rule.applyDaysBefore);
  if (rule.maxDays !== undefined && trip.days !== null && overMaxDays(trip.days, rule.maxDays)) {
    out.overMax = { maxDays: rule.maxDays };
  }
  return out;
}

export type CarryRowLine = { kind: 'applyBy' | 'dayLimit'; text: string };

/** Extra lines under a card row. A row with no carry rule gets none; the card says there is no rule instead (noRuleText). */
export function carryRowLines(result: CarryRuleResult, trip: Trip): CarryRowLine[] {
  const check = tripCheck(result.rule, result.kind, trip);
  const lines: CarryRowLine[] = [];
  if (check.applyBy) lines.push({ kind: 'applyBy', text: `Apply by ${formatDate(check.applyBy)}` });
  const maxDays = result.kind === 'none' ? undefined : result.rule?.maxDays;
  if (maxDays !== undefined) lines.push({ kind: 'dayLimit', text: dayLimitText(maxDays, trip.days) });
  return lines;
}

export function daysLabel(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}

/** The day limit, followed by the trip length when the trip is over it. */
export function dayLimitText(maxDays: number, tripDays: number | null): string {
  const limit = `Limit: ${daysLabel(maxDays)}.`;
  return tripDays !== null && overMaxDays(tripDays, maxDays) ? `${limit} Your trip is ${daysLabel(tripDays)}.` : limit;
}
