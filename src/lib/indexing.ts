import { entryForCountry, isEntryRules, type Country, type Drug } from '@/data';
import { carryRuleFor, hasCarryAnswer } from '@/data/carry-rules';

/** False only for an entry-rules page with no carry answer and status UNCONFIRMED. Always true for a full country. */
export function isIndexable(drug: Drug, country: Country): boolean {
  if (!isEntryRules(country)) return true;
  const e = entryForCountry(drug, country);
  return e.status !== 'UNCONFIRMED' || hasCarryAnswer(carryRuleFor(drug, country.code, e));
}

/** Paths `/drug/<id>/<slug>` for every drug × country page that search engines should index, in drug-then-country order. */
export function indexableDrugCountryPaths(drugs: readonly Drug[], countries: readonly Country[]): string[] {
  return drugs.flatMap((d) => countries.filter((c) => isIndexable(d, c)).map((c) => `/drug/${d.id}/${c.slug}`));
}
