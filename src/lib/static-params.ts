import { COUNTRIES, DRUGS, type Country, type Drug } from '@/data';

/** Params for /country/[slug]. Only shown countries: with dynamicParams off, any other slug is a 404. */
export function countryStaticParams(countries: readonly Country[] = COUNTRIES): { slug: string }[] {
  return countries.map((c) => ({ slug: c.slug }));
}

/** Params for /drug/[id]/[slug]. */
export function drugCountryStaticParams(
  drugs: readonly Drug[] = DRUGS,
  countries: readonly Country[] = COUNTRIES,
): { id: string; slug: string }[] {
  return drugs.flatMap((d) => countries.map((c) => ({ id: d.id, slug: c.slug })));
}
