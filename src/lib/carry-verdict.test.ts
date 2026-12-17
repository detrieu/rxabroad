import { describe, expect, it } from 'vitest';
import { entryFor, getDrug } from '@/data';
import { CARRY_DEFAULTS, CONTROLLED_RULE, carryRuleFor, type Rule } from '@/data/carry-rules';
import { carryLead } from './carry-page';
import { VERDICTS, VERDICT_LABEL, carryVerdict, verdictTone } from './carry-verdict';

describe('VERDICT_LABEL', () => {
  it('has a non-empty label for every verdict, and no others', () => {
    expect(Object.keys(VERDICT_LABEL)).toEqual(VERDICTS);
    for (const v of VERDICTS) expect(VERDICT_LABEL[v]).toBeTruthy();
  });
  it('covers every verdict used in the rule data', () => {
    const rules: (Rule | undefined)[] = [
      ...Object.values(CARRY_DEFAULTS).flatMap((c) => [c.rx, c.otc]),
      ...Object.values(CONTROLLED_RULE).flatMap((r) => [r, ...Object.values(r.byDrug ?? {})]),
    ];
    for (const rule of rules) if (rule?.verdict) expect(VERDICT_LABEL[rule.verdict]).toBeTruthy();
  });
});

describe('verdictTone', () => {
  it('keeps a default neutral', () => {
    expect(verdictTone({ kind: 'default' })).toBe('DEFAULT');
    expect(verdictTone({ kind: 'default', caution: 'CONTROLLED' })).toBe('DEFAULT');
  });
  it('follows the caution for a controlled result', () => {
    expect(verdictTone({ kind: 'controlled', caution: 'CONTROLLED' })).toBe('CONTROLLED');
    expect(verdictTone({ kind: 'controlled', caution: 'BANNED' })).toBe('BANNED');
  });
});

describe('carryVerdict', () => {
  it('is null with no kind, no verdict or no rule', () => {
    expect(carryVerdict({ kind: 'none', rule: { text: 'x', verdict: 'allowed' } })).toBeNull();
    expect(carryVerdict({ kind: 'controlled', caution: 'CONTROLLED', rule: { text: 'x' } })).toBeNull();
    expect(carryVerdict({ kind: 'controlled', caution: 'BANNED' })).toBeNull();
  });
  it('keeps a banned default neutral', () => {
    expect(carryVerdict({ kind: 'default', rule: { text: 'x', verdict: 'banned' } })).toEqual({ verdict: 'banned', label: 'Banned', tone: 'DEFAULT' });
  });
  it('gives Korea’s methylphenidate a permit verdict in the controlled tone', () => {
    const drug = getDrug('methylphenidate')!;
    const entry = entryFor(drug, 'KR');
    expect(entry.status).toBe('CONTROLLED');
    expect(carryVerdict(carryRuleFor(drug, 'KR', entry))).toMatchObject({ verdict: 'permit', tone: 'CONTROLLED' });
  });
});

describe('verdict and day limit on real data', () => {
  const lead = (id: string, code: 'NL' | 'IT' | 'MX' | 'GB' | 'JP') => {
    const drug = getDrug(id)!;
    return carryLead(carryRuleFor(drug, code, entryFor(drug, code)));
  };
  const rows = [
    ['amoxicillin', 'NL', 'allowed', 'DEFAULT', null],
    ['amoxicillin', 'IT', 'limit', 'DEFAULT', 'Allowed up to 30 days.'],
    ['amoxicillin', 'GB', 'limit', 'DEFAULT', null],
    ['methylphenidate', 'MX', 'document', 'CONTROLLED', null],
    ['methylphenidate', 'GB', 'limit', 'CONTROLLED', 'Allowed up to 90 days.'],
  ] as const;
  it.each(rows)('%s in %s', (id, code, verdict, tone, dayLimit) => {
    expect(lead(id, code)).toMatchObject({ verdict: { verdict, tone }, dayLimit });
  });
  it('gives Japan’s methylphenidate neither a verdict nor a day limit', () => {
    expect(lead('methylphenidate', 'JP')).toEqual({ verdict: null, dayLimit: null });
  });
  it('ignores rule fields when the kind is none', () => {
    expect(carryLead({ kind: 'none', rule: { text: 'x', verdict: 'limit', maxDays: 30 } })).toEqual({ verdict: null, dayLimit: null });
  });
});
