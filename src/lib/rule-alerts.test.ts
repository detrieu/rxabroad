import { describe, expect, it } from 'vitest';
import type { Country, Drug } from '@/data';
import { COUNTRIES as ALL_COUNTRIES } from '@/data/countries';
import type { CarryFor } from './rule-alerts';
import {
  FIRST_SEEN,
  currentFingerprints,
  diffFingerprints,
  ruleFingerprint,
  selectRuleAlerts,
  stableStringify,
  type ChangedPair,
  type FingerprintRow,
  type StoredRow,
} from './rule-alerts';
import type { ReminderTrip } from './trip-reminders';

const ALL = ALL_COUNTRIES as readonly Country[];
const drug = (entry: Record<string, unknown> = {}): Drug =>
  ({
    id: 'oxycodone',
    countries: { JP: { brand: 'A', status: 'RX', confidence: 'high', note: 'n', source: 's', ...entry } },
  }) as unknown as Drug;
const carry =
  (rule: Record<string, unknown> = {}, kind: 'controlled' | 'default' = 'controlled'): CarryFor =>
  () => ({ kind, rule: { text: 't', source: 's', checkedAt: '2026-01-01', maxDays: 30, ...rule } });

describe('ruleFingerprint', () => {
  it('is stable and 16 hex characters', () => {
    const fp = ruleFingerprint(drug(), 'JP', carry());
    expect(fp).toMatch(/^[0-9a-f]{16}$/);
    expect(ruleFingerprint(drug(), 'JP', carry())).toBe(fp);
  });

  it('ignores key order', () => {
    const a = ruleFingerprint(drug({ brand: 'A', status: 'RX' }), 'JP', carry({ maxDays: 30, permit: true }));
    const b = ruleFingerprint(drug({ status: 'RX', brand: 'A' }), 'JP', carry({ permit: true, maxDays: 30 }));
    expect(a).toBe(b);
    expect(stableStringify({ a: 1, b: { d: 1, c: [{ y: 1, x: 2 }] } })).toBe(stableStringify({ b: { c: [{ x: 2, y: 1 }], d: 1 }, a: 1 }));
    expect(stableStringify({ a: undefined, b: 1 })).toBe('{"b":1}');
  });

  it('changes with status, maxDays and kind', () => {
    const base = ruleFingerprint(drug(), 'JP', carry());
    expect(ruleFingerprint(drug({ status: 'CONTROLLED' }), 'JP', carry())).not.toBe(base);
    expect(ruleFingerprint(drug(), 'JP', carry({ maxDays: 90 }))).not.toBe(base);
    expect(ruleFingerprint(drug(), 'JP', carry({}, 'default'))).not.toBe(base);
  });

  it('ignores text, source, checkedAt, note and brand', () => {
    const base = ruleFingerprint(drug(), 'JP', carry());
    expect(ruleFingerprint(drug({ note: 'other', brand: 'B' }), 'JP', carry({ text: 'new', source: 'x', checkedAt: '2027-01-01' }))).toBe(base);
  });

  it('changes with a yes/no permit, not with free-text rule fields', () => {
    const base = ruleFingerprint(drug(), 'JP', carry({ permit: true, maxSupply: 'One month', documents: 'A copy of the prescription' }));
    expect(ruleFingerprint(drug(), 'JP', carry({ permit: false, maxSupply: 'One month', documents: 'A copy of the prescription' }))).not.toBe(base);
    expect(ruleFingerprint(drug(), 'JP', carry({ permit: true, maxSupply: 'One months', documents: 'A copy of your prescription' }))).toBe(base);
    const phrase = ruleFingerprint(drug(), 'JP', carry({ permit: 'Yes, above one month' }));
    expect(ruleFingerprint(drug(), 'JP', carry({ permit: 'Yes, above 1 month' }))).toBe(phrase);
  });

  it('gives null for a hidden country', () => {
    const hidden = ALL.find((c) => c.hidden)!;
    expect(ruleFingerprint(drug(), hidden.code, carry())).toBeNull();
  });

  it('holds no hidden country in currentFingerprints', () => {
    const hidden = new Set(ALL.filter((c) => c.hidden).map((c) => c.code as string));
    const rows = currentFingerprints();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => hidden.has(r.country))).toBe(false);
  });
});

describe('diffFingerprints', () => {
  const today = '2027-01-24';
  const cur = (fingerprint: string): FingerprintRow => ({ drugId: 'oxycodone', country: 'JP', fingerprint });
  const old = (fingerprint: string, changedOn: string): StoredRow => ({ drugId: 'oxycodone', country: 'JP', fingerprint, changedOn });

  it('sets a baseline from an empty table', () => {
    const d = diffFingerprints([], [cur('a')], today);
    expect(d.baseline).toBe(true);
    expect(d.inserts).toEqual([{ ...cur('a'), changedOn: FIRST_SEEN }]);
    expect(d.changed).toEqual([]);
  });

  it('updates and reports a changed fingerprint', () => {
    const d = diffFingerprints([old('a', FIRST_SEEN)], [cur('b')], today);
    expect(d.updates).toEqual([cur('b')]);
    expect(d.changed).toEqual([{ drugId: 'oxycodone', code: 'JP', changedOn: today }]);
    expect(d.inserts).toEqual([]);
  });

  it('inserts a new pair without an alert', () => {
    const d = diffFingerprints([{ drugId: 'other', country: 'FR', fingerprint: 'x', changedOn: FIRST_SEEN }], [cur('a')], today);
    expect(d.baseline).toBe(false);
    expect(d.inserts).toEqual([{ ...cur('a'), changedOn: FIRST_SEEN }]);
    expect(d.changed).toEqual([]);
  });

  it('leaves a stored row that is gone from the data', () => {
    const d = diffFingerprints([old('a', FIRST_SEEN)], [], today);
    expect(d).toEqual({ baseline: false, inserts: [], updates: [], changed: [] });
  });

  it('finds the same pair again on a same-day re-run', () => {
    const d = diffFingerprints([old('b', today)], [cur('b')], today);
    expect(d.updates).toEqual([]);
    expect(d.changed).toEqual([{ drugId: 'oxycodone', code: 'JP', changedOn: today }]);
  });

  it('does nothing for an unchanged older row', () => {
    for (const changedOn of [FIRST_SEEN, '2027-01-01']) {
      expect(diffFingerprints([old('a', changedOn)], [cur('a')], today)).toEqual({ baseline: false, inserts: [], updates: [], changed: [] });
    }
  });
});

describe('selectRuleAlerts', () => {
  const today = '2027-01-24';
  const trip = (over: Partial<ReminderTrip> = {}): ReminderTrip => ({
    id: 't1',
    userId: 'user_a',
    depart: '2027-03-15',
    days: 10,
    destinations: ['JP'],
    meds: ['oxycodone'],
    ...over,
  });
  const pair = (code: string, drugId = 'oxycodone'): ChangedPair => ({ drugId, code: code as ChangedPair['code'], changedOn: today });
  const run = (t: ReminderTrip, changed: ChangedPair[], over: { consented?: string[]; sent?: string[] } = {}) =>
    selectRuleAlerts({ trips: [t], changed, today, consented: new Set(over.consented ?? ['user_a']), sent: new Set(over.sent ?? []) });

  it('alerts for a changed medicine and country on the trip', () => {
    expect(run(trip(), [pair('JP')])).toEqual([
      { tripId: 't1', userId: 'user_a', countries: [{ code: 'JP', changedOn: today, kind: `rule:JP:${today}` }] },
    ]);
  });
  it('ignores a country not on the trip', () => expect(run(trip(), [pair('FR')])).toEqual([]));
  it('ignores a medicine not on the trip', () => expect(run(trip(), [pair('JP', 'other')])).toEqual([]));
  it('skips a trip that is over', () => expect(run(trip({ depart: '2027-01-01', days: 5 }), [pair('JP')])).toEqual([]));
  it('skips a trip with no depart', () => expect(run(trip({ depart: null }), [pair('JP')])).toEqual([]));
  it('skips an owner without consent', () => expect(run(trip(), [pair('JP')], { consented: [] })).toEqual([]));
  it('skips a kind already sent', () => expect(run(trip(), [pair('JP')], { sent: [`t1 rule:JP:${today}`] })).toEqual([]));
  it('lists two changed countries in destination order', () => {
    const out = run(trip({ destinations: ['JP', 'FR'] }), [pair('FR'), pair('JP')]);
    expect(out).toHaveLength(1);
    expect(out[0].countries.map((c) => c.code)).toEqual(['JP', 'FR']);
  });
  it('lists a country once for two changed medicines', () => {
    const out = run(trip({ meds: ['oxycodone', 'other'] }), [pair('JP'), pair('JP', 'other')]);
    expect(out[0].countries).toHaveLength(1);
  });
});
