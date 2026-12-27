'use client';

import { CheckIcon, CloudIcon, LoaderCircleIcon, LogInIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import Link from 'next/link';
import { SignInButton } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { MAX_TRIP_NAME } from '@/lib/trips';
import { useTrips } from '@/lib/use-trips';
import { cn } from '@/lib/utils';
import type { CountryCode } from '@/data';
import { Flag } from './Flag';

interface TripsPanelProps {
  meds: string[];
  dests: CountryCode[];
  setMeds: (ids: string[]) => void;
  setDests: (codes: CountryCode[]) => void;
}

/** Saved trips for signed-in travelers; the open trip autosaves as the card changes (see useTrips). */
export function TripsPanel({ meds, dests, setMeds, setDests }: TripsPanelProps) {
  const {
    isPending, userId, trips, loadFailed, retry, consented, agree, setAgree, active, activeId, name, setName, saveState,
    open, startNew, saveAsNew, remove, withdraw, tripEmails, tripEmailsPending, setTripEmails,
  } = useTrips(meds, dests, setMeds, setDests);

  const heading = (
    <h2 className="font-heading flex items-center gap-2 text-lg font-bold">
      <CloudIcon className="text-primary size-5" /> Saved trips
    </h2>
  );

  if (isPending) {
    return <section className="no-print bg-card h-28 animate-pulse rounded-2xl border p-5 shadow-sm" aria-busy="true" />;
  }

  if (!userId) {
    return (
      <section className="no-print bg-card rounded-2xl border p-5 shadow-sm">
        {heading}
        <p className="text-muted-foreground mt-1.5 text-sm">
          Without an account, your card stays in this browser only.
        </p>
        <SignInButton mode="redirect" forceRedirectUrl="/my-meds">
          <Button className="mt-3 w-full"><LogInIcon /> Sign in to save trips</Button>
        </SignInButton>
      </section>
    );
  }

  // No save form here: without the list, it isn't known whether the traveler agreed to saving medicines.
  if (loadFailed) {
    return (
      <section className="no-print bg-card rounded-2xl border p-5 shadow-sm">
        {heading}
        <p role="alert" className="mt-1.5 text-sm">We couldn’t load your trips. Try again.</p>
        <Button variant="outline" className="mt-3 w-full" onClick={retry}>Try again</Button>
      </section>
    );
  }

  return (
    <section aria-labelledby="trips-heading" className="no-print bg-card rounded-2xl border p-5 shadow-sm">
      <div id="trips-heading">{heading}</div>

      {active ? (
        <div className="mt-3">
          <label htmlFor="trip-name" className="text-muted-foreground mb-1.5 block font-mono text-[0.65rem] tracking-[0.2em] uppercase">
            Editing trip
          </label>
          <Input id="trip-name" value={name} maxLength={MAX_TRIP_NAME} onChange={(e) => setName(e.target.value)} />
          <p className="text-muted-foreground mt-1.5 flex items-center gap-1.5 text-xs" aria-live="polite">
            {saveState === 'saving' && <><LoaderCircleIcon className="size-3.5 animate-spin" /> Saving…</>}
            {saveState === 'saved' && <><CheckIcon className="text-ink-otc size-3.5" /> Saved to your account</>}
            {saveState === 'error' && <span className="text-destructive">Couldn’t save. Check your connection.</span>}
            {saveState === 'idle' && 'Changes save automatically.'}
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={startNew}>
            <PlusIcon /> Start a new card
          </Button>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-muted-foreground text-sm">
            {meds.length || dests.length ? 'Save your current card to your account.' : 'Build a card below, then save it as a trip.'}
          </p>
          {!consented && (
            <label className="mt-3 flex items-start gap-2.5 text-sm leading-snug">
              <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
              <span>
                I agree that Rx Abroad stores the medicines in my trips with my account, to show them to me and, if I turn on trip emails, to work out permit deadlines. I can
                delete them at any time. <Link href="/privacy#health" className="text-primary underline underline-offset-4">Privacy</Link>
              </span>
            </label>
          )}
          <Button className="mt-3 w-full" onClick={saveAsNew} disabled={(!meds.length && !dests.length) || (!consented && !agree)}>
            <PlusIcon /> Save as trip
          </Button>
        </div>
      )}

      {trips && trips.length > 0 && (
        <div className="mt-5">
          <p className="text-muted-foreground mb-1.5 font-mono text-[0.65rem] tracking-[0.2em] uppercase">Your trips · {trips.length}</p>
          <ul className="grid gap-1.5">
            {trips.map((trip) => (
              <li key={trip.id} className={cn('flex items-center gap-1 rounded-lg border', trip.id === activeId && 'border-primary bg-secondary')}>
                <button
                  type="button"
                  onClick={() => open(trip)}
                  aria-current={trip.id === activeId ? 'true' : undefined}
                  className="hover:bg-muted min-w-0 flex-1 rounded-l-lg px-3 py-2 text-left"
                >
                  <span className="block truncate text-sm font-medium">{trip.name}</span>
                  <span className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1 text-xs">
                    {trip.destinations.map((c) => <Flag key={c} code={c} className="h-2.5" />)}
                    <span className="ml-0.5">{trip.meds.length} med{trip.meds.length === 1 ? '' : 's'}</span>
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive mr-1"
                  aria-label={`Delete trip ${trip.name}`}
                  onClick={() => remove(trip)}
                >
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {consented && trips && trips.length > 0 && (
        <div className="mt-4">
          <label className="flex items-start gap-2.5 text-sm leading-snug">
            <Checkbox checked={tripEmails} disabled={tripEmailsPending} onCheckedChange={(v) => setTripEmails(v === true)} className="mt-0.5" />
            <span>Email me about my saved trips: permit deadlines, and rule changes for my medicines in those countries. Rx Abroad uses the medicines in my trips to work out what to send.</span>
          </label>
          <p className="text-muted-foreground mt-1 text-xs">
            Sent to the email on your account. Only for trips with a departure date. Emails name the country and date, never your medicines.
          </p>
        </div>
      )}

      {consented && (
        <button type="button" onClick={withdraw} className="text-muted-foreground hover:text-destructive mt-4 text-xs underline underline-offset-4">
          Stop saving my medicines and delete all trips
        </button>
      )}
    </section>
  );
}
