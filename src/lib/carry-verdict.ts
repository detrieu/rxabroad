import type { CautionTone } from '@/components/CautionBox';
import type { CarryRuleResult, Verdict } from '@/data/carry-rules';

export const VERDICTS: readonly Verdict[] = ['allowed', 'limit', 'document', 'permit', 'banned'];

// Draft wording, for the pharmacist to rule on.
export const VERDICT_LABEL: Record<Verdict, string> = {
  allowed: 'Allowed',
  limit: 'Allowed, with limits',
  document: 'Allowed with documents',
  permit: 'Permit needed',
  banned: 'Banned',
};

export type VerdictTone = CautionTone;
export type CarryVerdict = { verdict: Verdict; label: string; tone: VerdictTone };

/** A country default is always neutral, whatever its verdict. */
export function verdictTone(result: Pick<CarryRuleResult, 'kind' | 'caution'>): VerdictTone {
  return result.kind === 'default' ? 'DEFAULT' : (result.caution ?? 'DEFAULT');
}

export function carryVerdict(result: CarryRuleResult): CarryVerdict | null {
  const verdict = result.kind === 'none' ? undefined : result.rule?.verdict;
  return verdict ? { verdict, label: VERDICT_LABEL[verdict], tone: verdictTone(result) } : null;
}
