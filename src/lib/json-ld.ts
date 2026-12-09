import type { Country, CountryEntry, Drug } from '@/data/types';
import { carryQuestion } from '@/lib/carry-page';
import { SITE_NAME, SITE_URL } from '@/lib/site';

export interface Crumb {
  name: string;
  url: string;
}

const WEBSITE = { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL } as const;

export function breadcrumbList(crumbs: Crumb[]) {
  return {
    '@type': 'BreadcrumbList' as const,
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem' as const, position: i + 1, name: c.name, item: c.url })),
  };
}

export function drugInCountryJsonLd(
  drug: Drug, country: Country, entry: CountryEntry,
  opts: { questionFirst: boolean; ruleCheckedAt?: string } = { questionFirst: false },
): object {
  const url = `${SITE_URL}/drug/${drug.id}/${country.slug}`;
  const entryDate = entry.verified?.checked ?? entry.reviewed;
  const lastReviewed =
    opts.questionFirst && opts.ruleCheckedAt && (!entryDate || opts.ruleCheckedAt > entryDate) ? opts.ruleCheckedAt : entryDate;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'MedicalWebPage',
        name: opts.questionFirst ? carryQuestion(drug.generic, country.name) : `${drug.generic} in ${country.name}`,
        url,
        inLanguage: 'en',
        about: { '@type': 'Drug', name: drug.generic, nonProprietaryName: drug.generic },
        ...(lastReviewed ? { lastReviewed } : {}),
        isPartOf: WEBSITE,
      },
      breadcrumbList([
        { name: 'All medicines', url: SITE_URL },
        { name: country.name, url: `${SITE_URL}/country/${country.slug}` },
        { name: drug.generic, url },
      ]),
    ],
  };
}

export function drugJsonLd(drug: Drug): object {
  const url = `${SITE_URL}/drug/${drug.id}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'MedicalWebPage',
        name: drug.generic,
        url,
        inLanguage: 'en',
        about: { '@type': 'Drug', name: drug.generic, nonProprietaryName: drug.generic },
        isPartOf: WEBSITE,
      },
      breadcrumbList([
        { name: 'All medicines', url: SITE_URL },
        { name: drug.generic, url },
      ]),
    ],
  };
}

export function countryJsonLd(country: Country): object {
  const url = `${SITE_URL}/country/${country.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: country.name, url, inLanguage: 'en', isPartOf: WEBSITE },
      breadcrumbList([
        { name: 'All medicines', url: SITE_URL },
        { name: country.name, url },
      ]),
    ],
  };
}

export function websiteJsonLd(): object {
  return { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL };
}

// JSON in a script tag: escape "<" so no value can close the tag.
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
