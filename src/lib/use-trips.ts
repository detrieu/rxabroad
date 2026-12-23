'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@clerk/nextjs';
import { useActiveTripId, useTripDates } from '@/lib/my-meds';
import { defaultTripName, type Trip } from '@/lib/trips';
import {
  createTrip, deleteTrip, giveHealthDataConsent, giveTripEmailsConsent, listTrips, updateTrip, withdrawHealthDataConsent,
  withdrawTripEmailsConsent,
} from '@/app/my-meds/actions';
import type { CountryCode } from '@/data';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Saved trips for the signed-in traveler: loading them, the health-data consent, and autosaving the open trip as the
 * card changes. TripsPanel only renders what this returns. The server re-checks the session, consent and ownership on
 * every action, so nothing here is a security boundary.
 */
export function useTrips(
  meds: string[],
  dests: CountryCode[],
  setMeds: (ids: string[]) => void,
  setDests: (codes: CountryCode[]) => void,
) {
  const { isLoaded, userId: clerkUserId } = useAuth();
  const userId = clerkUserId ?? null;
  const isPending = !isLoaded;
  const [tripDates, setTripDates] = useTripDates();
  // Trips are stored with the user they belong to, so switching accounts never shows stale trips.
  const [loaded, setLoaded] = useState<{ userId: string; trips: Trip[]; consented: boolean; tripEmails: boolean } | null>(null);
  const trips = userId && loaded?.userId === userId ? loaded.trips : null;
  const consented = !!userId && loaded?.userId === userId && loaded.consented;
  const tripEmails = !!userId && loaded?.userId === userId && loaded.tripEmails;
  // A failed load is not an empty list: say so, so nobody thinks their trips are gone.
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const loadFailed = !!userId && failedFor === userId;
  const [tripEmailsPending, setTripEmailsPending] = useState(false);
  const [agree, setAgree] = useState(false);
  const setTrips = useCallback(
    (update: (list: Trip[]) => Trip[]) => setLoaded((prev) => (prev ? { ...prev, trips: update(prev.trips) } : prev)),
    [],
  );
  const [activeId, setActiveId] = useActiveTripId();
  const active = trips?.find((t) => t.id === activeId) ?? null;

  // The name being edited belongs to one trip; switching trips shows that trip's saved name.
  const [draft, setDraft] = useState<{ id: string; name: string } | null>(null);
  const name = active ? (draft?.id === active.id ? draft.name : active.name) : '';
  const setName = (value: string) => active && setDraft({ id: active.id, name: value });

  const [saveResult, setSaveResult] = useState<'saved' | 'error' | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    listTrips()
      .then(({ trips: list, consented, tripEmails: emails }) => {
        if (cancelled) return;
        setLoaded({ userId, trips: list, consented, tripEmails: emails });
        // Forget an "open" trip that isn't this user's (e.g. after switching accounts or deleting elsewhere).
        if (activeId && !list.some((t) => t.id === activeId)) setActiveId(null);
      })
      .catch(() => !cancelled && setFailedFor(userId));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the user changes or retries
  }, [userId, attempt]);

  function retry() {
    setFailedFor(null);
    setAttempt((n) => n + 1);
  }

  // Autosave the open trip when the card or its name differs from what's saved (debounced).
  const trimmedName = name.trim() || active?.name || '';
  const dirty =
    !!active && (!same(active.meds, meds) || !same(active.destinations, dests) || trimmedName !== active.name ||
      active.depart !== tripDates.depart || active.days !== tripDates.days);
  useEffect(() => {
    if (!active || !dirty) return;
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const updated = await updateTrip(active.id, {
          name: trimmedName, meds, destinations: dests, depart: tripDates.depart, days: tripDates.days,
        });
        if (stale) return;
        if (!updated) throw new Error('missing');
        setTrips((list) => [updated, ...list.filter((x) => x.id !== updated.id)]);
        setSaveResult('saved');
      } catch {
        if (!stale) setSaveResult('error');
      }
    }, 700);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [active, dirty, meds, dests, trimmedName, tripDates, setTrips]);

  let saveState: SaveState = 'idle';
  if (dirty) saveState = saveResult === 'error' ? 'error' : 'saving';
  else if (saveResult === 'saved') saveState = 'saved';

  function open(trip: Trip) {
    setActiveId(trip.id);
    setMeds(trip.meds);
    setDests(trip.destinations);
    setTripDates({ depart: trip.depart, days: trip.days });
    setDraft(null);
    setSaveResult(null);
  }

  function startNew() {
    setActiveId(null);
    setSaveResult(null);
  }

  async function saveAsNew() {
    try {
      if (!consented) {
        await giveHealthDataConsent();
        setLoaded((prev) => (prev ? { ...prev, consented: true } : prev));
      }
      const trip = await createTrip({
        name: defaultTripName(dests), meds, destinations: dests, depart: tripDates.depart, days: tripDates.days,
      });
      setTrips((list) => [trip, ...list]);
      setActiveId(trip.id);
      setDraft(null);
      setSaveResult('saved');
      toast.success(`Saved “${trip.name}”`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save the trip');
    }
  }

  async function remove(trip: Trip) {
    if (!window.confirm(`Delete “${trip.name}”? This can’t be undone.`)) return;
    try {
      await deleteTrip(trip.id);
      setTrips((list) => list.filter((t) => t.id !== trip.id));
      if (trip.id === activeId) setActiveId(null);
      toast.success('Trip deleted');
    } catch {
      toast.error('Could not delete the trip');
    }
  }

  async function withdraw() {
    if (!window.confirm('Stop saving your medicines? This deletes all your saved trips and can’t be undone.')) return;
    try {
      await withdrawHealthDataConsent();
      setLoaded((prev) => (prev ? { ...prev, trips: [], consented: false, tripEmails: false } : prev));
      setActiveId(null);
      setAgree(false);
      toast.success('Saved trips deleted');
    } catch {
      toast.error('Could not delete your trips');
    }
  }

  async function setTripEmails(on: boolean) {
    if (tripEmailsPending) return;
    setTripEmailsPending(true);
    try {
      await (on ? giveTripEmailsConsent() : withdrawTripEmailsConsent());
      setLoaded((prev) => (prev ? { ...prev, tripEmails: on } : prev));
    } catch {
      toast.error('Could not change trip emails');
    } finally {
      setTripEmailsPending(false);
    }
  }

  return {
    isPending, userId, trips, loadFailed, retry, consented, agree, setAgree, active, activeId, name, setName, saveState,
    open, startNew, saveAsNew, remove, withdraw, tripEmails, tripEmailsPending, setTripEmails,
  };
}
