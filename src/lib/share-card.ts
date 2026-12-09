import { SHOWN_COUNTRIES } from '@/data/countries';
import { STATUS } from '@/data/status';
import type { Country, CountryEntry, Drug } from '@/data/types';
import { formatDate } from '@/lib/dates';

export interface ShareCard {
  generic: string;
  country: Country;
  statusLabel: string;
  checked: string | null;
}

/** "Checked <date>" from the registry check, else the pharmacist review, else null. */
export function checkedLine(entry: Pick<CountryEntry, 'verified' | 'reviewed'>): string | null {
  const date = entry.verified?.checked ?? entry.reviewed;
  return date ? `Checked ${formatDate(date)}` : null;
}

/** Null when the id is unknown or hidden, or the slug is not a shown country. A shown country with no entry
 *  gives "Status unknown" and checked null, the same as entryFor's fallback on the page. */
export function shareCard(drugs: readonly Drug[], id: string, slug: string): ShareCard | null {
  const drug = drugs.find((d) => d.id === id && !d.hidden);
  const country = SHOWN_COUNTRIES.find((c) => c.slug === slug);
  if (!drug || !country) return null;
  const entry = drug.countries[country.code];
  if (!entry) return { generic: drug.generic, country, statusLabel: STATUS.UNCONFIRMED.label, checked: null };
  return {
    generic: drug.generic,
    country,
    statusLabel: (STATUS[entry.status] ?? STATUS.UNCONFIRMED).label,
    checked: checkedLine(entry),
  };
}
