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

export type CarryRowLine = { kind: 'notChecked' | 'applyBy' | 'overMax'; text: string };

export function carryRowLines(result: CarryRuleResult, trip: Trip): CarryRowLine[] {
  if (result.kind === 'none' && !result.caution) return [{ kind: 'notChecked', text: 'Carry rule not checked yet.' }];
  const check = tripCheck(result.rule, result.kind, trip);
  const lines: CarryRowLine[] = [];
  if (check.applyBy) lines.push({ kind: 'applyBy', text: `Apply by ${formatDate(check.applyBy)}` });
  if (check.overMax) {
    lines.push({ kind: 'overMax', text: `Your trip is longer than the ${check.overMax.maxDays} days this rule allows.` });
  }
  return lines;
}

export function daysLabel(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}
