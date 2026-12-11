export type CountryCode =
  | 'US' | 'GB' | 'CA' | 'DE' | 'FR' | 'MX' | 'IN'
  | 'ET' | 'JP' | 'VN' | 'SG' | 'MA' | 'PT' | 'TR' | 'IT' | 'ES'
  | 'NL' | 'IE' | 'AU' | 'KR' | 'AE'
  | 'ID' | 'GR';

export type Status =
  | 'OTC' | 'RX' | 'MIXED' | 'PHARMACY'
  | 'CONTROLLED' | 'BANNED' | 'UNCONFIRMED' | 'UNAVAILABLE';

export type Confidence = 'high' | 'medium' | 'low';

export interface Country {
  code: CountryCode;
  name: string;
  slug: string;
  /** Kept in the data but left off the site, e.g. while no official registry can be checked. */
  hidden?: boolean;
  /**
   * 'full' (default when missing): local brands checked against a registry.
   * 'entry-rules': the pages answer "Can I bring it?" from sourced rules and statuses only. Entries hold
   * status, source, note and review fields like any entry, with `brand: "Not known"`. The site shows
   * "Local brand not checked yet" in its place (see entryForCountry). "Not sold here" is shown as it is.
   */
  kind?: 'full' | 'entry-rules';
}

/** Travel-essentials group; unset for everything else (shown under "Other"). */
export type KitGroup = 'pain' | 'allergy' | 'cold' | 'stomach' | 'motion' | 'skin' | 'womens' | 'clinic';

/** What a traveler is trying to treat. A medicine can be sold for several. */
export type SymptomId =
  | 'pain' | 'sprains' | 'hay-fever' | 'bites-hives' | 'cold'
  | 'travelers-diarrhea' | 'heartburn' | 'constipation'
  | 'motion-sickness' | 'jet-lag' | 'fungal-skin' | 'cuts' | 'emergency-contraception'
  | 'malaria-prevention' | 'altitude-sickness' | 'severe-allergy';

export interface Symptom {
  /** Also the URL slug: /symptom/<id>. */
  id: SymptomId;
  title: string;
  kit: KitGroup;
  /** Other words a traveler might type for it. */
  keywords?: string;
}

export interface StatusMeta {
  label: string;
  cls: string;
}

/** 'absent': the register lists no product with this ingredient, which confirms "Not sold here". */
export type VerificationCheck = 'brand' | 'ingredient' | 'status' | 'absent';

/** Written by scripts/verify/run.mjs when an official registry confirms the entry. */
export interface Verification {
  /** Display name of the registry, e.g. "Health Canada DPD". */
  registry: string;
  /** The registry's own id for the matched record (RxCUI, DPD drug code, licence no., CIS), or the term searched for an absence. */
  id: string;
  url: string;
  /** ISO date (YYYY-MM-DD) of the check. */
  checked: string;
  checks: VerificationCheck[];
}

export interface CountryEntry {
  brand: string;
  status: Status;
  confidence: Confidence;
  note: string | null;
  source: string | null;
  /** The generic name in the country's own language, where it differs from the English one. */
  localName?: string;
  verified?: Verification;
  /** Date a pharmacist reviewed an entry that no registry record confirms. */
  reviewed?: string;
  /** A pharmacist's advice for travelers on this entry, shown unsigned with its date. */
  pharmacistNote?: PharmacistNote;
}

export interface PharmacistNote {
  text: string;
  /** YYYY-MM-DD the note was written or last revised. */
  date: string;
}

export interface Drug {
  id: string;
  generic: string;
  usAlt: string | null;
  cls: string;
  atc: string;
  /** RxNorm ingredient id; lets the live US-name lookup map RxNorm ingredients to this drug. */
  rxcui?: string;
  kit?: KitGroup;
  /** Kept in drugs.json but left off the site, e.g. a new medicine whose countries are still being ruled. */
  hidden?: boolean;
  symptoms?: SymptomId[];
  countries: Partial<Record<CountryCode, CountryEntry>>;
}
