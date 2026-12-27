import { hasName, statusMeta } from '@/data';
import { CAUTION_TEXT, hasCarryAnswer, type CarryRuleResult, type Rule } from '@/data/carry-rules';
import type { Country, CountryEntry, Drug } from '@/data/types';
import { carryVerdict, type CarryVerdict } from '@/lib/carry-verdict';
import { formatDate } from '@/lib/dates';
import { dayLimitText } from '@/lib/trip-check';

export const MAX_DESCRIPTION = 160;

/** Shown where there is no carry answer: not sold there, status unknown, or no official rule for medicines like it. */
export const NO_RULE_TEXT = 'We have no official rule for bringing this in. Ask the country’s embassy before you travel.';

/** The line for a medicine with no carry answer, else null, so a missing rule never looks like permission. */
export function noRuleText(carry: CarryRuleResult): string | null {
  return hasCarryAnswer(carry) ? null : NO_RULE_TEXT;
}

/** The one name to put in a title: the first brand, or the local generic name. */
export function askName(entry: CountryEntry) {
  if (!hasName(entry)) return null;
  const generic = entry.brand.match(/^Sold generic as "([^"]+)"/);
  return generic ? generic[1] : entry.brand.split(' / ')[0].replace(/\s*\(.*\)\s*$/, '');
}

export function carryQuestion(generic: string, countryName: string): string {
  return `Can you bring ${generic} into ${countryName}?`;
}

/** The text up to the first sentence end. A full stop followed by a digit does not end it. */
export function firstSentence(text: string): string {
  const m = text.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return (m ? m[0] : text).trim();
}

/** Cut at a word boundary to at most `max` characters, with no trailing space or comma and no ellipsis. */
export function truncateAtWord(text: string, max = MAX_DESCRIPTION): string {
  if (text.length <= max) return text;
  let slice = text.slice(0, max);
  if (text[max] !== ' ') {
    const i = slice.lastIndexOf(' ');
    if (i === -1) return slice;
    slice = slice.slice(0, i);
  }
  return slice.trimEnd().replace(/[,;:]+$/, '');
}

export function carryDescription(text: string, name: string | null): string {
  return truncateAtWord(firstSentence(text) + (name ? ` Ask for ${name}.` : ''));
}

/** "Checked <date>" when the rule has a check date, else null. */
export function ruleCheckedLine(rule?: Pick<Rule, 'checkedAt'>): string | null {
  return rule?.checkedAt ? `Checked ${formatDate(rule.checkedAt)}` : null;
}

/** The verdict and day limit shown with the carry answer on the medicine pages, where there is no trip to compare. */
export function carryLead(carry: CarryRuleResult): { verdict: CarryVerdict | null; dayLimit: string | null } {
  const maxDays = carry.kind === 'none' ? undefined : carry.rule?.maxDays;
  return { verdict: carryVerdict(carry), dayLimit: maxDays === undefined ? null : dayLimitText(maxDays, null) };
}

export function drugInCountryMeta(drug: Drug, country: Country, entry: CountryEntry, carry: CarryRuleResult): { title: string; description: string } {
  const name = askName(entry);
  if (hasCarryAnswer(carry)) {
    return {
      title: carryQuestion(drug.generic, country.name),
      description: carryDescription(carry.rule?.text ?? (carry.caution ? CAUTION_TEXT[carry.caution] : undefined) ?? '', name),
    };
  }
  const ask = !name ? entry.brand.toLowerCase()
    : entry.brand.startsWith('Sold generic as') ? `ask for "${name}", sold as a generic`
    : `ask for ${entry.brand}`;
  return {
    title: `${drug.generic} in ${country.name}${name ? `: ${name}` : ''}`,
    description:
      `${drug.generic}${drug.usAlt ? ` (${drug.usAlt})` : ''} in ${country.name}: ` +
      `${ask}. Status: ${statusMeta(entry.status).label}.` +
      (entry.verified ? ` Checked against ${entry.verified.registry} on ${formatDate(entry.verified.checked)}.` : ''),
  };
}
