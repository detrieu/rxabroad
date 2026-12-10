import { createHash } from 'node:crypto';
import { COUNTRIES, DRUGS, entryFor, isCountryCode, type Country, type CountryCode, type CountryEntry, type Drug } from '@/data';
import { carryRuleFor, type CarryRuleResult } from '@/data/carry-rules';
import { sentKey, tripIsOver, type ReminderTrip } from './trip-reminders';

/** changed_on for a pair seen for the first time (baseline or new pair): never counts as a change. */
export const FIRST_SEEN = '1970-01-01';

/** Held, not sent, when one run changes more pairs than this (a country-wide edit): the rows are still written. */
export const RULE_ALERT_MAX_PAIRS = 50;

/** Most rule alert emails one run sends. Keeps room under the shared daily cap (EMAIL_DAILY_CAP) for permit reminders and confirm emails. */
export const RULE_ALERT_MAX_SENDS = 40;

/**
 * Structured rule fields that change what the traveler is told. Free text is left out, so rewording or fixing a typo
 * never emails anyone: text, source, checkedAt, thresholdPct, maxSupply, documents, and `permit` when it is a phrase
 * (see ruleFingerprint). A change in paperwork reaches travelers through `verdict`, which the pharmacist sets.
 * Changing this list, or the payload shape in ruleFingerprint, changes every fingerprint. Re-baseline in the same deploy
 * (`truncate public.rule_fingerprints`), or every traveler with a dated trip gets an email.
 */
export const RULE_FIELDS = ['verdict', 'permit', 'maxDays', 'applyDaysBefore', 'thresholdMg', 'thresholdNeeds'] as const;

export type CarryFor = (drug: Drug, code: CountryCode, entry: CountryEntry) => CarryRuleResult;

/** JSON with object keys sorted at every depth; undefined values are dropped. */
export function stableStringify(value: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === 'object') {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>)
          .filter(([, x]) => x !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
          .map(([k, x]) => [k, sort(x)]),
      );
    }
    return v;
  };
  return JSON.stringify(sort(value));
}

/**
 * Null when `code` isn't a shown country. Otherwise the first 16 hex characters of the sha256 of what the traveler is
 * told: the entry's status, the carry kind and caution, and the RULE_FIELDS present on the rule.
 */
export function ruleFingerprint(drug: Drug, code: string, carryFor: CarryFor = carryRuleFor): string | null {
  if (!isCountryCode(code)) return null;
  const entry = entryFor(drug, code);
  const result = carryFor(drug, code, entry);
  let rule: Record<string, unknown> | null = null;
  if (result.rule) {
    rule = {};
    const source = result.rule as Record<string, unknown>;
    for (const f of RULE_FIELDS) if (source[f] !== undefined) rule[f] = source[f];
    // `permit` is Yes/No or a phrase; only the Yes/No counts.
    if (typeof rule.permit !== 'boolean') delete rule.permit;
  }
  // Changing this payload shape changes every fingerprint: re-baseline as noted at RULE_FIELDS.
  const payload = stableStringify({ status: entry.status, kind: result.kind, caution: result.caution ?? null, rule });
  return createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export type FingerprintRow = { drugId: string; country: CountryCode; fingerprint: string };

/** Every drug × country with a non-null fingerprint. Defaults are the shown data. */
export function currentFingerprints(
  drugs: readonly Drug[] = DRUGS,
  countries: readonly Country[] = COUNTRIES,
  carryFor?: CarryFor,
): FingerprintRow[] {
  const out: FingerprintRow[] = [];
  for (const drug of drugs) {
    for (const c of countries) {
      const fingerprint = ruleFingerprint(drug, c.code, carryFor);
      if (fingerprint !== null) out.push({ drugId: drug.id, country: c.code, fingerprint });
    }
  }
  return out;
}

export type StoredRow = { drugId: string; country: string; fingerprint: string; changedOn: string };
export type ChangedPair = { drugId: string; code: CountryCode; changedOn: string };
export type FingerprintDiff = {
  baseline: boolean;
  inserts: (FingerprintRow & { changedOn: string })[];
  updates: FingerprintRow[];
  changed: ChangedPair[];
};

const pairKey = (drugId: string, country: string) => `${drugId} ${country}`;

/** Old against new fingerprints: the rows to write and the pairs that changed today. */
export function diffFingerprints(stored: readonly StoredRow[], current: readonly FingerprintRow[], today: string): FingerprintDiff {
  if (!stored.length) {
    return { baseline: true, inserts: current.map((r) => ({ ...r, changedOn: FIRST_SEEN })), updates: [], changed: [] };
  }
  const byKey = new Map(stored.map((s) => [pairKey(s.drugId, s.country), s]));
  const inserts: FingerprintDiff['inserts'] = [];
  const updates: FingerprintRow[] = [];
  const changed: ChangedPair[] = [];
  for (const row of current) {
    const old = byKey.get(pairKey(row.drugId, row.country));
    if (!old) {
      inserts.push({ ...row, changedOn: FIRST_SEEN });
    } else if (old.fingerprint !== row.fingerprint) {
      updates.push(row);
      changed.push({ drugId: row.drugId, code: row.country, changedOn: today });
    } else if (old.changedOn === today) {
      changed.push({ drugId: row.drugId, code: row.country, changedOn: today });
    }
  }
  return { baseline: false, inserts, updates, changed };
}

/** `rule:${code}:${changedOn}`. It holds a country and a date, never a medicine. */
export const ruleAlertKind = (code: string, changedOn: string) => `rule:${code}:${changedOn}`;

export type AlertCountry = { code: CountryCode; changedOn: string; kind: string };
export type RuleAlert = { tripId: string; userId: string; countries: AlertCountry[] };

/** One alert per trip that has a departure date, isn't over, has a consented owner and a changed medicine in a country not yet sent. */
export function selectRuleAlerts(input: {
  trips: readonly ReminderTrip[];
  changed: readonly ChangedPair[];
  today: string;
  consented: ReadonlySet<string>;
  sent: ReadonlySet<string>;
}): RuleAlert[] {
  const out: RuleAlert[] = [];
  for (const trip of input.trips) {
    if (!trip.depart || !input.consented.has(trip.userId)) continue;
    if (tripIsOver(trip.depart, trip.days, input.today)) continue;
    const countries: AlertCountry[] = [];
    const seen = new Set<string>();
    for (const code of trip.destinations) {
      if (!isCountryCode(code) || seen.has(code)) continue;
      seen.add(code);
      const pair = input.changed.find((p) => p.code === code && trip.meds.includes(p.drugId));
      if (!pair) continue;
      const kind = ruleAlertKind(code, pair.changedOn);
      if (input.sent.has(sentKey(trip.id, kind))) continue;
      countries.push({ code, changedOn: pair.changedOn, kind });
    }
    if (countries.length) out.push({ tripId: trip.id, userId: trip.userId, countries });
  }
  return out;
}
