import { cleanTripInput } from './trips';
import { parseLayovers } from './my-meds';
import type { CountryCode } from '@/data';
import type { TripDates } from './trip-dates';

export type SharedTrip = { meds: string[]; dests: CountryCode[]; layovers: CountryCode[]; dates: TripDates };

const MAX_HASH = 6000;

/**
 * The part of a trip link after "#". Browsers never send it to a server, so the medicines stay between the people who
 * have the link. It must never move into the path or the query.
 */
export function tripHash({ meds, dests, layovers, dates }: SharedTrip): string {
  const p = new URLSearchParams({ trip: '1', m: meds.join(','), c: dests.join(',') });
  if (layovers.length) p.set('l', layovers.join(','));
  if (dates.depart) p.set('d', dates.depart);
  if (dates.days) p.set('n', String(dates.days));
  return `#${p.toString().replace(/%2C/g, ',')}`;
}

/** Reads a trip link's hash. Unknown medicines, countries and dates are dropped; null when nothing usable is left. */
export function parseTripHash(hash: string): SharedTrip | null {
  if (hash.length > MAX_HASH) return null;
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (p.get('trip') !== '1') return null;
  const list = (key: string) => (p.get(key) ?? '').split(',').filter(Boolean);
  const n = p.get('n');
  const t = cleanTripInput({ name: '', meds: list('m'), destinations: list('c'), depart: p.get('d'), days: n && /^\d+$/.test(n) ? Number(n) : null });
  if (!t.meds.length && !t.destinations.length) return null;
  const dests = t.destinations as CountryCode[];
  return { meds: t.meds, dests, layovers: parseLayovers(list('l').join(','), dests), dates: { depart: t.depart, days: t.days } };
}
