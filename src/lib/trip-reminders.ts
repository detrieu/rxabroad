import { entryFor, getDrug, isCountryCode, type CountryCode } from '@/data';
import { carryRuleFor, type Rule } from '@/data/carry-rules';
import { applyBy } from './trip-check';

/** Days before the apply-by date when a reminder goes out, furthest first. */
export const REMINDER_DAYS = [30, 14] as const;

export type ReminderTrip = {
  id: string;
  userId: string;
  depart: string | null;
  days: number | null;
  destinations: string[];
  meds: string[];
};
export type DueCountry = { code: CountryCode; applyBy: string; kind: string };
export type DueEmail = { tripId: string; userId: string; depart: string; countries: DueCountry[] };
export type RuleFor = (drugId: string, code: CountryCode) => Rule | undefined;

/** The deadline date is part of the key, so a trip whose dates move gets reminders for the new deadline. */
export const reminderKind = (daysBefore: number, code: string, applyByDate: string) =>
  `apply-${daysBefore}:${code}:${applyByDate}`;
export const sentKey = (tripId: string, kind: string) => `${tripId} ${kind}`;

/** getDrug + isCountryCode guard, carryRuleFor(drug, code, entryFor(drug, code)); undefined when kind === 'none'. */
export const ruleForCarry: RuleFor = (drugId, code) => {
  const drug = getDrug(drugId);
  if (!drug || !isCountryCode(code)) return undefined;
  const result = carryRuleFor(drug, code, entryFor(drug, code));
  return result.kind === 'none' ? undefined : result.rule;
};

const addDays = (iso: string, n: number) => applyBy(iso, -n);

/** Over when depart + days <= today, or depart <= today when days is null. */
export function tripIsOver(depart: string, days: number | null, today: string): boolean {
  return addDays(depart, days ?? 0) <= today;
}

/** Earliest applyBy per destination (destination order) over every med whose rule sets applyDaysBefore. */
export function countryDeadlines(trip: ReminderTrip, ruleFor: RuleFor = ruleForCarry): { code: CountryCode; applyBy: string }[] {
  if (!trip.depart) return [];
  const out: { code: CountryCode; applyBy: string }[] = [];
  for (const code of trip.destinations) {
    if (!isCountryCode(code)) continue;
    let earliest: string | null = null;
    for (const med of trip.meds) {
      const days = ruleFor(med, code)?.applyDaysBefore;
      if (days === undefined) continue;
      const by = applyBy(trip.depart, days);
      if (earliest === null || by < earliest) earliest = by;
    }
    if (earliest !== null) out.push({ code, applyBy: earliest });
  }
  return out;
}

/**
 * The nearest mark `today` has reached for a deadline, or null before the first mark and after the deadline. Reached,
 * not exactly on: a trip saved late still gets its reminder, and so does one whose day the job missed.
 */
export function reachedMark(applyByDate: string, today: string): number | null {
  if (today > applyByDate) return null;
  return REMINDER_DAYS.filter((n) => applyBy(applyByDate, n) <= today).at(-1) ?? null;
}

/**
 * Which emails go out on `today`: for each trip that has a departure date, isn't over and belongs to a consented
 * owner, the countries whose nearest reached mark (30 or 14 days before the deadline) wasn't sent before.
 */
export function selectReminders(
  input: { trips: ReminderTrip[]; today: string; consented: ReadonlySet<string>; sent: ReadonlySet<string> },
  ruleFor: RuleFor = ruleForCarry,
): DueEmail[] {
  const out: DueEmail[] = [];
  for (const trip of input.trips) {
    if (!trip.depart || !input.consented.has(trip.userId)) continue;
    if (tripIsOver(trip.depart, trip.days, input.today)) continue;
    const countries: DueCountry[] = [];
    for (const { code, applyBy: by } of countryDeadlines(trip, ruleFor)) {
      const mark = reachedMark(by, input.today);
      if (mark === null) continue;
      const kind = reminderKind(mark, code, by);
      if (!input.sent.has(sentKey(trip.id, kind))) countries.push({ code, applyBy: by, kind });
    }
    if (countries.length) out.push({ tripId: trip.id, userId: trip.userId, depart: trip.depart, countries });
  }
  return out;
}
