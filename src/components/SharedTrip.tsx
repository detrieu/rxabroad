'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { Share2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { getCountry, getDrug } from '@/data';
import { useReplaceCard } from '@/lib/my-meds';
import { parseTripHash, tripHash, type SharedTrip } from '@/lib/trip-link';
import { Button } from '@/components/ui/button';

const HASH_CHANGED = 'rxabroad-hash';

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  window.addEventListener(HASH_CHANGED, onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener(HASH_CHANGED, onChange);
  };
}

/** Takes the medicines out of the address bar once the traveler has chosen. */
function clearHash() {
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  window.dispatchEvent(new Event(HASH_CHANGED));
}

/** Shown when the page was opened from a trip link. The card changes only if the traveler says so. */
export function SharedTripNotice({ hasCard }: { hasCard: boolean }) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');
  const shared = useMemo(() => parseTripHash(hash), [hash]);
  const replace = useReplaceCard();
  if (!shared) return null;
  const stops = shared.dests.map((c) => getCountry(c)?.name).filter(Boolean);
  const meds = shared.meds.map((id) => getDrug(id)?.generic).filter(Boolean);
  return (
    <section aria-labelledby="shared-trip-heading" className="no-print bg-card border-primary mb-6 rounded-2xl border p-5 shadow-sm">
      <h2 id="shared-trip-heading" className="font-heading text-lg font-bold">Open this shared trip?</h2>
      {stops.length > 0 && <p className="mt-1.5 text-sm"><span className="text-muted-foreground">Stops:</span> {stops.join(' → ')}</p>}
      {meds.length > 0 && <p className="mt-1 text-sm"><span className="text-muted-foreground">Medicines:</span> {meds.join(', ')}</p>}
      {hasCard && <p className="text-muted-foreground mt-2 text-sm">It replaces the card you have now. Your saved trips stay as they are.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => { replace(shared); clearHash(); }}>Open trip</Button>
        <Button variant="outline" onClick={clearHash}>{hasCard ? 'Keep my card' : 'Not now'}</Button>
      </div>
    </section>
  );
}

export function CopyTripLink({ trip }: { trip: SharedTrip }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/my-meds${tripHash(trip)}`);
      toast.success('Trip link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  }
  return (
    <div className="max-w-xs">
      <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={copy}>
        <Share2Icon /> Copy trip link
      </Button>
      <p className="text-muted-foreground px-2.5 text-xs">The link lists your medicines. Share it only with people you trust.</p>
    </div>
  );
}
