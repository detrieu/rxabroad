import { describe, expect, it } from 'vitest';
import { entryFor, getDrug } from '@/data';
import { carryRuleFor } from './carry-rules';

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
