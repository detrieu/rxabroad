import { describe, expect, it } from 'vitest';
import { COUNTRIES, DRUGS, entryFor, getDrug } from '@/data';
import type { CountryCode, CountryEntry, Drug, Status } from '@/data/types';
import { CARRY_DEFAULTS, CONTROLLED_RULE, carryRuleFor, hasCarryAnswer, type CarryDefaults, type DefaultRule } from './carry-rules';

const ruleFor = (id: string, code: 'JP' | 'US') => {
  const drug = getDrug(id)!;
  return carryRuleFor(drug, code, entryFor(drug, code)).rule;
};

describe('carry-rule thresholds', () => {
  it('passes Japan’s psychotropic limits through, in mg, with a certificate above them', () => {
    expect(ruleFor('alprazolam', 'JP')).toMatchObject({ thresholdMg: 72, thresholdNeeds: 'certificate' });
    expect(ruleFor('methylphenidate', 'JP')).toMatchObject({ thresholdMg: 2160, thresholdNeeds: 'certificate' });
  });

  it('keeps the mg limit in step with the limit stated in the rule text', () => {
    expect(ruleFor('alprazolam', 'JP')!.text).toContain('up to 72 mg in total');
    expect(ruleFor('methylphenidate', 'JP')!.text).toContain('up to 2.16 g in total');
  });

  it('sets no limit where the source gives none', () => {
    expect(ruleFor('oxycodone', 'JP')?.thresholdMg).toBeUndefined();
    expect(ruleFor('alprazolam', 'US')?.thresholdMg).toBeUndefined();
  });
});

const FIXTURE: Drug = { id: 'fixture', generic: 'Fixture', usAlt: null, cls: '', atc: '', countries: {} };
const entry = (status: Status): CountryEntry => ({ brand: '', status, confidence: 'low', note: null, source: null });
const RX_DEFAULT: DefaultRule = { text: 'Fixture Rx default.', source: 'https://example.org/rx', checkedAt: '2026-01-01', verdict: 'limit', maxDays: 90, applyDaysBefore: 0 };
const OTC_DEFAULT: DefaultRule = { ...RX_DEFAULT, text: 'Fixture OTC default.' };
const RX_DEFAULT_UNREG: DefaultRule = { ...RX_DEFAULT, coversUnregistered: true };
const DEFAULTS: CarryDefaults = { GB: { rx: RX_DEFAULT, otc: OTC_DEFAULT }, JP: { rx: RX_DEFAULT } };
const run = (code: CountryCode, status: Status, defaults: CarryDefaults = DEFAULTS, drug: Drug = FIXTURE) => carryRuleFor(drug, code, entry(status), defaults);

describe('carry-rule country defaults', () => {
  it('gives the rx default for RX and MIXED', () => {
    for (const status of ['RX', 'MIXED'] as const) {
      const r = run('GB', status);
      expect(r).toEqual({ rule: RX_DEFAULT, kind: 'default' });
      expect(r.caution).toBeUndefined();
    }
  });

  it('gives the otc default for OTC and PHARMACY', () => {
    for (const status of ['OTC', 'PHARMACY'] as const) {
      const r = run('GB', status);
      expect(r.rule).toEqual(OTC_DEFAULT);
      expect(r.kind).toBe('default');
      expect(r.caution).toBeUndefined();
    }
  });

  it('does not fall back between rx and otc', () => {
    expect(run('JP', 'OTC')).toEqual({ kind: 'none' });
    expect(run('GB', 'RX', { GB: { otc: OTC_DEFAULT } })).toEqual({ kind: 'none' });
  });

  it('gives nothing for UNCONFIRMED', () => {
    const r = run('GB', 'UNCONFIRMED');
    expect(r).toEqual({ kind: 'none' });
    expect(r.rule).toBeUndefined();
    expect(r.caution).toBeUndefined();
  });

  it('gives UNAVAILABLE the rx default only when it covers unregistered medicines', () => {
    expect(run('GB', 'UNAVAILABLE')).toEqual({ kind: 'none' });
    const r = run('GB', 'UNAVAILABLE', { GB: { rx: RX_DEFAULT_UNREG } });
    expect(r).toEqual({ rule: RX_DEFAULT_UNREG, kind: 'default' });
    expect(r.rule).toMatchObject({ coversUnregistered: true });
  });

  it('never falls through to a default for CONTROLLED or BANNED', () => {
    // Morocco has defaults here and no controlled rule of its own.
    const ma: CarryDefaults = { MA: { rx: RX_DEFAULT_UNREG, otc: OTC_DEFAULT } };
    expect(run('MA', 'CONTROLLED', ma)).toEqual({ rule: undefined, caution: 'CONTROLLED', kind: 'controlled' });
    expect(run('MA', 'BANNED', ma)).toEqual({ caution: 'BANNED', kind: 'controlled' });
    expect(run('JP', 'BANNED').rule).toBeUndefined();
    expect(run('JP', 'BANNED').caution).toBe('BANNED');
  });

  it('lets a rule for the medicine win over a default', () => {
    const r = carryRuleFor(getDrug('alprazolam')!, 'JP', entry('RX'), DEFAULTS);
    expect(r.kind).toBe('controlled');
    expect(r.caution).toBe('CONTROLLED');
    expect(r.rule!.text).toContain('up to 72 mg in total');
  });

  it('never gives a caution with a default', () => {
    for (const status of ['RX', 'MIXED'] as const) expect(run('GB', status).caution).toBeUndefined();
    expect(run('GB', 'UNAVAILABLE', { GB: { rx: RX_DEFAULT_UNREG } }).caution).toBeUndefined();
  });

  it('passes the structured fields through', () => {
    expect(run('GB', 'RX').rule).toMatchObject({ verdict: 'limit', maxDays: 90, applyDaysBefore: 0, checkedAt: '2026-01-01', source: 'https://example.org/rx' });
  });

  it('ships only defaults the pharmacist has reviewed', () => {
    for (const [code, rules] of Object.entries(CARRY_DEFAULTS)) {
      for (const [rule, r] of Object.entries(rules)) expect(r.reviewed, `${code} ${rule}`).toBeTruthy();
    }
  });
});

// A copy of the function before country defaults, to check nothing changes while the defaults are empty.
function legacyCarryRuleFor(drug: Drug, code: CountryCode, entry: CountryEntry) {
  const countryRule = CONTROLLED_RULE[code];
  const rule = countryRule?.byDrug?.[drug.id] ?? (entry.status === 'CONTROLLED' ? countryRule : undefined);
  const caution = entry.status === 'BANNED' || entry.status === 'CONTROLLED' ? entry.status : rule ? 'CONTROLLED' : undefined;
  const own = rule && { text: rule.text, source: rule.source, permit: rule.permit, maxSupply: rule.maxSupply, documents: rule.documents, thresholdMg: rule.thresholdMg, thresholdNeeds: rule.thresholdNeeds, verdict: rule.verdict, maxDays: rule.maxDays, checkedAt: rule.checkedAt };
  return { rule: own, caution };
}

describe('carry-rule parity with the previous behaviour', () => {
  it('matches for every medicine and shown country', () => {
    for (const drug of DRUGS) {
      for (const country of COUNTRIES) {
        const e = entryFor(drug, country.code);
        const now = carryRuleFor(drug, country.code, e, {});
        const before = legacyCarryRuleFor(drug, country.code, e);
        expect(now.rule).toEqual(before.rule);
        expect(now.caution).toBe(before.caution);
        if (now.rule) expect(now.rule).not.toHaveProperty('byDrug');
        expect(now.kind).toBe(now.caution ? 'controlled' : 'none');
      }
    }
  });
});

describe('hasCarryAnswer', () => {
  it('is true for a medicine rule, a country controlled rule, and a caution with no rule', () => {
    expect(hasCarryAnswer(carryRuleFor(getDrug('alprazolam')!, 'JP', entry('RX'), {}))).toBe(true);
    const us = carryRuleFor(FIXTURE, 'US', entry('CONTROLLED'), {});
    expect(us.rule).toBeDefined();
    expect(hasCarryAnswer(us)).toBe(true);
    expect(hasCarryAnswer(run('GB', 'CONTROLLED', {}))).toBe(true);
    expect(hasCarryAnswer(run('GB', 'BANNED', {}))).toBe(true);
  });

  it('is true for a country default and false when there is no carry rule', () => {
    expect(hasCarryAnswer(run('GB', 'RX'))).toBe(true);
    expect(hasCarryAnswer(run('GB', 'RX', {}))).toBe(false);
  });
});
