'use client';

import { useMemo, useState } from 'react';
import { SearchIcon, Trash2Icon } from 'lucide-react';
import { COUNTRIES, DRUGS, getCountry, getDrug, type Country, type CountryCode, type Drug } from '@/data';
import { useLayovers, useMyDestinations, useMyMeds, useTripDates } from '@/lib/my-meds';
import { drugMatches } from '@/lib/search';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { Flag } from './Flag';
import { NotCoveredYet } from './NotCoveredYet';
import { PrintButton } from './Toolbar';
import { TravelPass } from './TravelPass';
import { TripDatesFields } from './TripDatesFields';
import { TripsPanel } from './TripsPanel';
import { SaveExportGuide } from './SaveExportGuide';
import { CopyTripLink, SharedTripNotice } from './SharedTrip';

function matchesFilter(drug: Drug, q: string) {
  if (!q) return true;
  return drugMatches(drug, q).matches;
}

export function MyMedsCard() {
  const { meds: storedMeds, toggle, clear, setMeds } = useMyMeds();
  const [dests, setDests] = useMyDestinations();
  const [trip] = useTripDates();
  const [layovers, setLayovers] = useLayovers();
  const [filter, setFilter] = useState('');
  const legs = dests.map(getCountry).filter((c): c is Country => !!c);
  const options = DRUGS.filter((d) => matchesFilter(d, filter.trim()));
  // The stored list isn't checked against the drug data (see useMyMeds), so ids no longer in it are dropped here,
  // before they reach the card or a saved trip.
  const savedDrugs = useMemo(() => storedMeds.map(getDrug).filter((d): d is Drug => !!d), [storedMeds]);
  const meds = useMemo(() => savedDrugs.map((d) => d.id), [savedDrugs]);

  return (
    <>
    <SharedTripNotice hasCard={meds.length > 0 || dests.length > 0} />
    <SaveExportGuide hasCard={legs.length > 0 && savedDrugs.length > 0} cardCount={legs.length} />
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] print:block">
      {/* Saved trips + builder */}
      <div className="no-print grid grid-cols-[minmax(0,1fr)] gap-4 lg:sticky lg:top-4">
      <TripsPanel meds={meds} dests={dests} setMeds={setMeds} setDests={setDests} />
      <section aria-labelledby="pick-heading" className="bg-card rounded-2xl border p-5 shadow-sm">
        <h2 id="pick-heading" className="font-heading text-lg font-bold">Build your card</h2>

        <div className="mt-4 mb-1.5 flex items-baseline justify-between gap-2">
          <p id="dest-label" className="text-muted-foreground font-mono text-[0.65rem] tracking-[0.2em] uppercase">
            Destinations {dests.length > 0 && `· ${dests.length} selected`}
          </p>
          {dests.length > 0 && (
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground -my-2 py-2 font-mono text-[0.65rem] tracking-wider uppercase underline-offset-4 hover:underline"
              onClick={() => setDests([])}
            >
              Clear
            </button>
          )}
        </div>
        <p className="text-muted-foreground mb-2 text-xs">Pick one or more, in the order you&apos;ll visit. Each gets its own card.</p>
        {/* Radix appends newly pressed values, so the array order is the order of selection = trip order. */}
        <ToggleGroup
          type="multiple"
          value={dests}
          onValueChange={(v) => setDests(v as CountryCode[])}
          spacing={1.5}
          className="w-full flex-wrap"
          aria-labelledby="dest-label"
        >
          {COUNTRIES.map((c) => {
            const leg = dests.indexOf(c.code);
            return (
              <ToggleGroupItem
                key={c.code}
                value={c.code}
                aria-label={leg >= 0 ? `${c.name}, leg ${leg + 1}` : c.name}
                className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground h-8 gap-1.5 rounded-full border px-2.5 text-xs data-[state=on]:border-transparent"
              >
                <Flag code={c.code} className="h-3" />
                {c.name}
                {leg >= 0 && (
                  <span className="bg-primary-foreground text-primary grid size-4 place-items-center rounded-full font-mono text-[0.6rem] font-semibold">
                    {leg + 1}
                  </span>
                )}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>

        {legs.length > 0 && (
          <>
            <p id="layover-label" className="text-muted-foreground mt-4 mb-1.5 font-mono text-[0.65rem] tracking-[0.2em] uppercase">
              Layovers
            </p>
            <ul aria-labelledby="layover-label" className="grid gap-1.5">
              {legs.map((c, i) => (
                <li key={c.code} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="bg-primary text-primary-foreground grid size-4 shrink-0 place-items-center rounded-full font-mono text-[0.6rem] font-semibold">
                      {i + 1}
                    </span>
                    <Flag code={c.code} className="h-3" />
                    {c.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <Checkbox
                      id={`layover-${c.code}`}
                      aria-label={`Layover in ${c.name}`}
                      checked={layovers.has(c.code)}
                      onCheckedChange={(on) =>
                        setLayovers(on === true ? [...layovers, c.code] : [...layovers].filter((x) => x !== c.code))
                      }
                    />
                    <label htmlFor={`layover-${c.code}`} className="text-muted-foreground text-xs">Layover</label>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        <TripDatesFields idPrefix="card" className="mt-4" />

        <label htmlFor="meds-filter" className="text-muted-foreground mt-5 mb-1.5 block font-mono text-[0.65rem] tracking-[0.2em] uppercase">
          Your medicines {meds.length > 0 && `· ${meds.length} selected`}
        </label>
        <div className="relative">
          <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            id="meds-filter"
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Brand or generic, e.g. Zoloft"
            autoComplete="off"
            spellCheck={false}
            className="pl-8"
          />
        </div>
        {/* Radix lays the viewport content out as a table, which grows to the longest name; block keeps it to the column width. */}
        <ScrollArea className="mt-2 h-72 rounded-lg border [&_[data-slot=scroll-area-viewport]>div]:!block">
          <div role="group" aria-label="Medicines" className="p-1">
            {options.length === 0 && (
              <>
                <p className="text-muted-foreground p-3 text-sm italic">No medicines match “{filter}”.</p>
                <NotCoveredYet query={filter} className="px-3 pb-3" />
              </>
            )}
            {options.map((d) => {
              const checked = meds.includes(d.id);
              return (
                <label
                  key={d.id}
                  className={cn('hover:bg-muted flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm', checked && 'bg-secondary')}
                >
                  <Checkbox checked={checked} onCheckedChange={() => toggle(d.id)} />
                  <span className="min-w-0">
                    <span className="block font-medium">{d.generic}</span>
                    {d.usAlt && <span className="text-muted-foreground block truncate text-xs">{d.usAlt}</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </ScrollArea>
        {meds.length > 0 && (
          <Button variant="ghost" size="sm" className="text-muted-foreground mt-3" onClick={clear}>
            <Trash2Icon /> Clear all
          </Button>
        )}
      </section>
      </div>

      {/* One boarding pass per leg of the trip */}
      <div className="grid gap-6">
        {legs.length === 0 ? (
          <TravelPass country={null} leg={0} legs={0} drugs={savedDrugs} onRemove={toggle} layover={false} trip={trip} />
        ) : (
          legs.map((country, i) => (
            <TravelPass key={country.code} country={country} leg={i + 1} legs={legs.length} drugs={savedDrugs} onRemove={toggle} layover={layovers.has(country.code)} trip={trip} />
          ))
        )}

        <div className="no-print -mt-3 flex flex-wrap items-start justify-end gap-x-2 gap-y-1">
          {meds.length > 0 && <CopyTripLink trip={{ meds, dests, layovers: dests.filter((c) => layovers.has(c)), dates: trip }} />}
          <PrintButton label={legs.length > 1 ? `Print ${legs.length} cards / Save as PDF` : 'Print card / Save as PDF'} />
        </div>
      </div>
    </div>
    </>
  );
}
