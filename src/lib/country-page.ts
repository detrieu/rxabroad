import { isEntryRules, type Country } from '@/data';

/** The intro line under a country page's title. */
export function countryIntro(country: Country, drugCount: number): string {
  if (isEntryRules(country)) {
    return `Which common medicines are banned or controlled in ${country.name}, and the rules for bringing your own.`;
  }
  return (
    `What ${drugCount} common medicines are sold as in ${country.name}, and whether you can buy them over the counter. ` +
    `Take extra care with anything controlled or banned if you're bringing your own.`
  );
}
