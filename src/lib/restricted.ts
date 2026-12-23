import { entryForCountry, type Country, type Drug, type Status } from '@/data';

export type RestrictedRow = { drug: Drug; banned: Country[]; controlled: Country[]; unknown: Country[] };

/** Every medicine that is banned or controlled in at least one of these countries, the most widely restricted first. */
export function restrictedRows(drugs: readonly Drug[], countries: readonly Country[]): RestrictedRow[] {
  return drugs
    .map((drug) => {
      const at = (status: Status) => countries.filter((c) => entryForCountry(drug, c).status === status);
      return { drug, banned: at('BANNED'), controlled: at('CONTROLLED'), unknown: at('UNCONFIRMED') };
    })
    .filter((r) => r.banned.length + r.controlled.length > 0)
    .sort((a, b) => b.banned.length + b.controlled.length - (a.banned.length + a.controlled.length) || a.drug.generic.localeCompare(b.drug.generic));
}
