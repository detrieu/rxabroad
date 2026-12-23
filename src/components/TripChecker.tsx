'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SearchIcon, XIcon } from 'lucide-react';
import { COUNTRIES, DRUGS, getCountry, getDrug, isCountryCode, type Country, type Drug } from '@/data';
import { useLayovers, useMyDestinations, useMyMeds } from '@/lib/my-meds';
import { CHECKED_HREF } from '@/lib/analytics';
import { drugMatches } from '@/lib/search';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Flag } from './Flag';
import { TripDatesFields } from './TripDatesFields';
import { NotCoveredYet } from './NotCoveredYet';
import { UsNameHint } from './UsNameHint';
import { normaliseQuery, showNotCovered } from '@/lib/notCovered';

const LABEL = 'text-muted-foreground mb-1.5 block font-mono text-[0.65rem] tracking-[0.2em] uppercase';

/** Home entry: medicines, stops, layovers and dates in one panel. It edits the same lists as the travel card. */
export function TripChecker({ className }: { className?: string }) {
  const router = useRouter();
  const { meds, toggle, setMeds } = useMyMeds();
  const [dests, setDests] = useMyDestinations();
  const [layovers, setLayovers] = useLayovers();
  const [query, setQuery] = useState('');
  const [coveredFor, setCoveredFor] = useState<string | null>(null);

  const q = query.trim();
  const hits = q ? DRUGS.filter((d) => drugMatches(d, q).matches) : [];
  const addable = hits.filter((d) => !meds.includes(d.id)).slice(0, 6);
  const addedDrugs = useMemo(() => meds.map(getDrug).filter((d): d is Drug => !!d), [meds]);
  const stops = dests.map(getCountry).filter((c): c is Country => !!c);

  return (
    <div className={cn('bg-card text-card-foreground max-w-2xl rounded-2xl p-4 shadow-lg', className)}>
      <div>
        <label htmlFor="trip-meds" className={LABEL}>Your medicines</label>
        <div className="relative">
          <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            id="trip-meds"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Brand or generic, e.g. Zoloft"
            autoComplete="off"
            spellCheck={false}
            className="pl-8"
          />
        </div>
        {addable.length > 0 && (
          <ul aria-label="Matching medicines" className="mt-2 rounded-lg border p-1">
            {addable.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  className="hover:bg-muted flex w-full items-center rounded-md px-2.5 py-2 text-left text-sm"
                  onClick={() => {
                    setMeds([...meds, d.id]);
                    setQuery('');
                  }}
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{d.generic}</span>
                    {d.usAlt && <span className="text-muted-foreground block truncate text-xs">{d.usAlt}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {q && hits.length === 0 && (
          <>
            <p className="text-muted-foreground p-3 text-sm italic">No medicines match “{q}”.</p>
            <UsNameHint query={q} onMatch={(f) => setCoveredFor(f ? normaliseQuery(q) : null)} onSearch={setQuery} />
            {showNotCovered(q, coveredFor) && <NotCoveredYet query={q} className="mt-3 px-3" />}
          </>
        )}
        {addedDrugs.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {addedDrugs.map((d) => (
              <li key={d.id} className="bg-secondary flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-xs">
                {d.generic}
                <button
                  type="button"
                  aria-label={`Remove ${d.generic}`}
                  className="hover:bg-muted grid size-6 place-items-center rounded-full"
                  onClick={() => toggle(d.id)}
                >
                  <XIcon className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4">
        <label htmlFor="trip-stop" className={LABEL}>Stops, in order</label>
        <select
          id="trip-stop"
          value=""
          onChange={(e) => {
            const v = e.target.value;
            if (isCountryCode(v)) setDests([...dests, v]);
          }}
          className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
        >
          <option value="" disabled>Add a stop</option>
          {COUNTRIES.filter((c) => !dests.includes(c.code)).map((c) => (
            <option key={c.code} value={c.code}>{c.name}</option>
          ))}
        </select>
        {stops.length > 0 && (
          <ul className="mt-2 grid gap-1.5">
            {stops.map((c, i) => (
              <li key={c.code} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border px-2.5 py-1.5 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="bg-primary text-primary-foreground grid size-4 shrink-0 place-items-center rounded-full font-mono text-[0.6rem] font-semibold">
                    {i + 1}
                  </span>
                  <Flag code={c.code} className="h-3" />
                  {c.name}
                </span>
                <span className="flex items-center gap-3">
                  <span className="flex items-center gap-2">
                    <Checkbox
                      id={`trip-layover-${c.code}`}
                      aria-label={`Layover in ${c.name}`}
                      checked={layovers.has(c.code)}
                      onCheckedChange={(on) =>
                        setLayovers(on === true ? [...layovers, c.code] : [...layovers].filter((x) => x !== c.code))
                      }
                    />
                    <label htmlFor={`trip-layover-${c.code}`} className="text-muted-foreground text-xs">Layover</label>
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${c.name}`}
                    className="hover:bg-muted grid size-6 place-items-center rounded-full"
                    onClick={() => setDests(dests.filter((x) => x !== c.code))}
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <TripDatesFields idPrefix="trip" className="mt-4" />

      <Button
        type="button"
        className="mt-4 w-full sm:w-auto"
        disabled={addedDrugs.length === 0 || dests.length === 0}
        onClick={() => router.push(CHECKED_HREF)}
      >
        Check my trip
      </Button>
    </div>
  );
}
