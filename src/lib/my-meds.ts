'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { DRUGS, getCountry, type CountryCode } from '@/data';
import { useStoredString } from './storage';

const MEDS_KEY = 'rxabroad-my-meds';
const DEST_KEY = 'rxabroad-my-dest';
const KNOWN_IDS = new Set(DRUGS.map((d) => d.id));

/** The traveler's saved med list (drug ids, in the order they were added). */
export function useMyMeds() {
  const [raw, setRaw] = useStoredString(MEDS_KEY);
  const meds = useMemo(
    () => (raw ? raw.split(',').filter((id) => KNOWN_IDS.has(id)) : []),
    [raw],
  );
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
    () => [...new Set(raw ? raw.split(',') : [])].filter((c): c is CountryCode => !!getCountry(c)),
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
