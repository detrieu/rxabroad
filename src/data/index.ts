import type { Country, CountryCode, CountryEntry, Drug, Status, Symptom } from './types';
import drugsJson from './drugs.json';
import { COUNTRIES as COUNTRY_LIST, SHOWN_COUNTRIES } from './countries';
import { STATUS } from './status';
import { MERGED_SYMPTOMS, SYMPTOMS as SYMPTOM_LIST } from './symptoms';

export * from './types';
export { STATUS };
export { KIT_GROUPS } from './kit';

export const COUNTRIES = SHOWN_COUNTRIES;
const HIDDEN = new Set<string>(COUNTRY_LIST.filter((c: Country) => c.hidden).map((c) => c.code));

/** Drops hidden drugs and strips hidden countries' entries from the rest. */
export function visibleDrugs(drugs: readonly Drug[], hiddenCountries: ReadonlySet<string>): Drug[] {
  return drugs
    .filter((d) => !d.hidden)
    .map((d) => ({
      ...d,
      countries: Object.fromEntries(Object.entries(d.countries).filter(([code]) => !hiddenCountries.has(code))),
    })) as Drug[];
}

// Hidden drugs and hidden countries' entries stay in drugs.json but never reach a page.
export const DRUGS = visibleDrugs(drugsJson as Drug[], HIDDEN);
export const SYMPTOMS: readonly Symptom[] = SYMPTOM_LIST;

const FALLBACK_ENTRY: CountryEntry = {
  brand: 'Unavailable', status: 'UNCONFIRMED', confidence: 'low', note: null, source: null,
};

export const ENTRY_RULES_BRAND = 'Local brand not checked yet';
export const isEntryRules = (country: Country): boolean => country.kind === 'entry-rules';

/** The entry to show for a country. Entry-rules countries show ENTRY_RULES_BRAND where no brand is known. */
export function entryForCountry(drug: Drug, country: Country): CountryEntry {
  const raw = drug.countries[country.code];
  if (!isEntryRules(country)) return raw ?? FALLBACK_ENTRY;
  if (!raw) return { ...FALLBACK_ENTRY, brand: ENTRY_RULES_BRAND };
  // Only an unknown brand gets the placeholder. "Not sold here" is a sourced fact and stays.
  if (raw.brand === 'Not known') return { ...raw, brand: ENTRY_RULES_BRAND };
  return raw;
}

const BY_CODE = new Map<string, Country>(COUNTRY_LIST.map((c: Country) => [c.code, c]));

export function entryFor(drug: Drug, code: CountryCode): CountryEntry {
  const country = BY_CODE.get(code);
  return country ? entryForCountry(drug, country) : (drug.countries[code] ?? FALLBACK_ENTRY);
}

// Countries not yet checked against an official registry: none of their entries carry a registry check.
const IN_PROGRESS = new Set(COUNTRIES.map((c) => c.code).filter((code) => !DRUGS.some((d) => d.countries[code]?.verified)));
export const isInProgress = (code: CountryCode) => IN_PROGRESS.has(code);
export const IN_PROGRESS_NOTE =
  'These entries have not been checked against the official medicines registry yet. Confirm with a local pharmacist before relying on them.';
export const ENTRY_RULES_NOTE = (countryName: string) =>
  `Local brand names for ${countryName} are not checked yet. These pages cover what you can bring in.`;
export const bannerNote = (country: Country): string =>
  isEntryRules(country) ? ENTRY_RULES_NOTE(country.name) : IN_PROGRESS_NOTE;

export function statusMeta(status: string) {
  return STATUS[status as keyof typeof STATUS] ?? STATUS.UNCONFIRMED;
}

export const getDrug = (id: string) => DRUGS.find((d) => d.id === id);
export const getCountryBySlug = (slug: string) => COUNTRIES.find((c) => c.slug === slug);
export const getCountry = (code: string) => COUNTRIES.find((c) => c.code === code);

const DRUG_IDS = new Set(DRUGS.map((d) => d.id));
const COUNTRY_CODES = new Set<string>(COUNTRIES.map((c) => c.code));
/** For checking ids that come from a request or from storage. */
export const isDrugId = (id: string) => DRUG_IDS.has(id);
export const isCountryCode = (code: string): code is CountryCode => COUNTRY_CODES.has(code);
/** False when there is no name to ask for: "Not sold here", "Not known" or the entry-rules placeholder. */
export const hasName = (entry: CountryEntry) =>
  !/^Not (sold here|known)$/.test(entry.brand) && entry.brand !== ENTRY_RULES_BRAND;

export const getSymptom = (id: string) => SYMPTOMS.find((s) => s.id === (MERGED_SYMPTOMS[id] ?? id));
export const drugsFor = (symptom: Symptom) => DRUGS.filter((d) => d.symptoms?.includes(symptom.id));

export function isSafeSource(source: string | null): source is string {
  return !!source && /^https?:\/\//i.test(source);
}

const RISK_RANK: Partial<Record<Status, number>> = { BANNED: 0, CONTROLLED: 1, RX: 2 };

/** Banned, controlled and Rx-only destinations first; the rest keep their usual order. */
export function riskFirst(drug: Drug, countries: readonly Country[]): Country[] {
  const rank = (co: Country) => RISK_RANK[entryFor(drug, co.code).status] ?? 3;
  return [...countries].sort((a, b) => rank(a) - rank(b));
}
