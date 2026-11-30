'use client';

import { useCallback, useEffect, useMemo } from 'react';
import type { CountryCode } from '@/data';
import { SHOWN_COUNTRIES } from '@/data/countries';
import { useStoredString } from './storage';

// The header uses these hooks on every page, so this file must not import the drug data from @/data:
// that would send all of drugs.json to every page.

const MEDS_KEY = 'rxabroad-my-meds';
const DEST_KEY = 'rxabroad-my-dest';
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

const ACTIVE_TRIP_KEY = 'rxabroad-active-trip';

/** Which saved trip (if any) the travel card is currently editing; changes autosave to it. */
export function useActiveTripId(): [string | null, (id: string | null) => void] {
  return useStoredString(ACTIVE_TRIP_KEY);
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
  useEffect(() => {
    if (!signedOut || !activeId || !navigator.onLine) return;
    clear();
    setDests([]);
    setActiveId(null);
  }, [signedOut, activeId, clear, setDests, setActiveId]);
}
