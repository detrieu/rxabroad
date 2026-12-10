import { getCountry, isCountryCode, isDrugId, type CountryCode } from '@/data';
import { parseTripDates, serializeTripDates } from './trip-dates';

export interface Trip {
  id: string;
  name: string;
  destinations: CountryCode[];
  meds: string[];
  depart: string | null;
  days: number | null;
  updatedAt: string;
}

export interface TripInput {
  name: string;
  destinations: string[];
  meds: string[];
  depart: string | null;
  days: number | null;
}

export const MAX_TRIPS_PER_USER = 50;
// Same limit as the name check in db/migrations/001_trips.sql.
export const MAX_TRIP_NAME = 80;
// Same limits as the checks in db/migrations/004_trips_limits.sql.
const MAX_DESTINATIONS = 30;
const MAX_MEDS = 150;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Keeps only known ids, de-duplicated, in the given order. Never trust client input. */
export function cleanTripInput(input: TripInput): TripInput {
  const name = String(input?.name ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_TRIP_NAME) || 'My trip';
  const destinations = [...new Set((input?.destinations ?? []).map(String))].filter(isCountryCode).slice(0, MAX_DESTINATIONS);
  const meds = [...new Set((input?.meds ?? []).map(String))].filter(isDrugId).slice(0, MAX_MEDS);
  // A pipe would break the "{depart}|{days}" format, so it makes the date invalid on its own.
  const depart = typeof input?.depart === 'string' && !input.depart.includes('|') ? input.depart : null;
  const days = typeof input?.days === 'number' ? input.days : null;
  const dates = parseTripDates(serializeTripDates({ depart, days }));
  return { name, destinations, meds, depart: dates.depart, days: dates.days };
}

export const isTripId = (id: unknown): id is string => typeof id === 'string' && UUID_RE.test(id);

/** Suggested name for a new trip, e.g. "Japan → France". */
export function defaultTripName(destinations: string[]) {
  const names = destinations.map((c) => getCountry(c)?.name).filter(Boolean);
  if (names.length === 0) return 'My trip';
  return names.length <= 3 ? names.join(' → ') : `${names.slice(0, 2).join(' → ')} + ${names.length - 2} more`;
}
