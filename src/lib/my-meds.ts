'use client';

import { useCallback, useEffect, useMemo } from 'react';
import type { CountryCode } from '@/data';
import { SHOWN_COUNTRIES } from '@/data/countries';
import { useStoredString } from './storage';
import { parseTripDates, serializeTripDates, type TripDates } from './trip-dates';

export { parseTripDates, serializeTripDates, type TripDates };

// The header uses these hooks on every page, so this file must not import the drug data from @/data:
// that would send all of drugs.json to every page.

const MEDS_KEY = 'rxabroad-my-meds';
const DEST_KEY = 'rxabroad-my-dest';
const TRIP_DATES_KEY = 'rxabroad-my-trip-dates';
const LAYOVERS_KEY = 'rxabroad-my-layovers';
const SHOWN_CODES = new Set<string>(SHOWN_COUNTRIES.map((c) => c.code));

/**
 * The traveler's saved med list (drug ids, in the order they were added). The ids aren't checked against the drug
 * list here; pages that show the medicines look each one up and skip any that no longer exist.
 */
export function useMyMeds() {
  const [raw, setRaw] = useStoredString(MEDS_KEY);
  const meds = useMemo(() => (raw ? raw.split(',').filter(Boolean) : []), [raw]);
  const save = useCallback((ids: string[]) => setRaw(ids.length ? ids.join(',') : null), [setRaw]);
  const toggle = useCallback(
    (id: string) => save(meds.includes(id) ? meds.filter((m) => m !== id) : [...meds, id]),
    [meds, save],
  );
  const clear = useCallback(() => save([]), [save]);
  return { meds, toggle, clear, setMeds: save };
}

/**
 * The trip's destinations, in the order the traveler picked them (one travel card per leg).
 * Stored comma-separated; a value saved by the old single-destination version still parses.
 */
export function useMyDestinations(): [CountryCode[], (codes: CountryCode[]) => void] {
  const [raw, setRaw] = useStoredString(DEST_KEY);
  const dests = useMemo(
    () => [...new Set(raw ? raw.split(',') : [])].filter((c): c is CountryCode => SHOWN_CODES.has(c)),
    [raw],
  );
  const save = useCallback((codes: CountryCode[]) => setRaw(codes.length ? codes.join(',') : null), [setRaw]);
  return [dests, save];
}

/** The stops flagged as layovers, kept only for stops still on the trip and returned in trip order. */
export function parseLayovers(raw: string | null, dests: readonly CountryCode[]): CountryCode[] {
  const flagged = new Set(raw ? raw.split(',') : []);
  return dests.filter((c) => flagged.has(c));
}

/** The trip's departure date and length in days. */
export function useTripDates(): [TripDates, (t: TripDates) => void] {
  const [raw, setRaw] = useStoredString(TRIP_DATES_KEY);
  const trip = useMemo(() => parseTripDates(raw), [raw]);
  const save = useCallback((t: TripDates) => setRaw(serializeTripDates(t)), [setRaw]);
  return [trip, save];
}

/** Which stops are layovers. Flags for stops no longer on the trip are removed from storage. */
export function useLayovers(): [ReadonlySet<CountryCode>, (codes: CountryCode[]) => void] {
  const [dests] = useMyDestinations();
  const [raw, setRaw] = useStoredString(LAYOVERS_KEY);
  const list = useMemo(() => parseLayovers(raw, dests), [raw, dests]);
  const set = useMemo(() => new Set(list), [list]);
  const save = useCallback(
    (codes: CountryCode[]) => {
      const kept = parseLayovers(codes.join(','), dests);
      setRaw(kept.length ? kept.join(',') : null);
    },
    [dests, setRaw],
  );
  useEffect(() => {
    if (raw === null) return;
    const next = list.length ? list.join(',') : null;
    if (next !== raw) setRaw(next);
  }, [raw, list, setRaw]);
  return [set, save];
}

const ACTIVE_TRIP_KEY = 'rxabroad-active-trip';

/** Which saved trip (if any) the travel card is currently editing; changes autosave to it. */
export function useActiveTripId(): [string | null, (id: string | null) => void] {
  return useStoredString(ACTIVE_TRIP_KEY);
}

/**
 * Replaces everything on the card with a shared trip. The open saved trip is closed first: autosave writes the card into
 * whichever trip is open, so it must not see the new medicines while the old trip is still active.
 */
export function useReplaceCard() {
  const [, setActiveId] = useActiveTripId();
  const [, setMeds] = useStoredString(MEDS_KEY);
  const [, setDests] = useStoredString(DEST_KEY);
  const [, setDates] = useStoredString(TRIP_DATES_KEY);
  const [, setLayovers] = useStoredString(LAYOVERS_KEY);
  return useCallback(
    (t: { meds: string[]; dests: CountryCode[]; layovers: CountryCode[]; dates: TripDates }) => {
      setActiveId(null);
      // Stops go in before layovers, because flags for stops not on the trip are removed.
      setDests(t.dests.join(',') || null);
      setLayovers(t.layovers.join(',') || null);
      setDates(serializeTripDates(t.dates));
      setMeds(t.meds.join(',') || null);
    },
    [setActiveId, setMeds, setDests, setDates, setLayovers],
  );
}

/**
 * Opening a saved trip copies its medicines into this browser. Once no one is signed in, that copy is removed, so the
 * next person on a shared computer doesn't see it. A list made without an account (no open trip) is left alone, and
 * nothing is cleared offline, where Clerk can't say who is signed in and the card must keep working.
 */
export function useForgetTripWhenSignedOut(signedOut: boolean) {
  const [activeId, setActiveId] = useActiveTripId();
  const { clear } = useMyMeds();
  const [, setDests] = useMyDestinations();
  const [, setTripDates] = useTripDates();
  const [, setLayovers] = useLayovers();
  useEffect(() => {
    if (!signedOut || !activeId || !navigator.onLine) return;
    clear();
    setDests([]);
    setTripDates({ depart: null, days: null });
    setLayovers([]);
    setActiveId(null);
  }, [signedOut, activeId, clear, setDests, setTripDates, setLayovers, setActiveId]);
}
