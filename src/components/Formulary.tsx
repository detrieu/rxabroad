'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ConstructionIcon, SearchIcon, XIcon } from 'lucide-react';
import { COUNTRIES, DRUGS, KIT_GROUPS, SYMPTOMS, getCountry, getSymptom, isInProgress, type CountryCode, type Drug } from '@/data';
import { drugMatches, visibleCountries } from '@/lib/search';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { CONTAINER } from './Masthead';
import { DrugEntry } from './DrugEntry';
import { Flag } from './Flag';
import { InProgressBanner } from './InProgressBanner';
import { PrintButton, SourcesToggle } from './Toolbar';
import { StepNumber, StepStrip, stepStates } from './Steps';
import { TripChecker } from './TripChecker';
import { NotCoveredYet } from './NotCoveredYet';
import { UsNameHint } from './UsNameHint';
import { normaliseQuery, showNotCovered } from '@/lib/notCovered';
import { useMyDestinations, useMyMeds } from '@/lib/my-meds';

/** Reads ?q=, ?c=JP,FR and ?s=cough so a shared link restores the same view. */
export function Formulary() {
  const params = useSearchParams();
  const initialCountries = (params.get('c') ?? '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter((c): c is CountryCode => !!getCountry(c));
  const initialSymptom = getSymptom(params.get('s') ?? '')?.id ?? '';
  return <FormularyView initialQuery={params.get('q') ?? ''} initialCountries={initialCountries} initialSymptom={initialSymptom} syncUrl />;
}

const NONE: CountryCode[] = [];

type View = 'essentials' | 'other' | 'all';
const VIEWS: { id: View; label: string; count: number; matches: (d: Drug) => boolean }[] = [
  { id: 'essentials', label: 'Travel essentials', matches: (d: Drug) => !!d.kit },
  { id: 'other', label: 'Other', matches: (d: Drug) => !d.kit },
  { id: 'all', label: 'All', matches: () => true },
].map((v) => ({ ...v, id: v.id as View, count: DRUGS.filter(v.matches).length }));

interface FormularyViewProps {
  initialQuery?: string;
  initialCountries?: CountryCode[];
  initialSymptom?: string;
  syncUrl?: boolean;
}

export function FormularyView({ initialQuery = '', initialCountries = [], initialSymptom = '', syncUrl = false }: FormularyViewProps) {
  const [rawQuery, setRawQuery] = useState(initialQuery);
  const [coveredFor, setCoveredFor] = useState<string | null>(null);
  const [symptomId, setSymptomId] = useState(initialSymptom);
  // Destinations are shared with the travel card. A link's ?c= wins for this view until the traveler
  // changes the selection; with no ?c=, the homepage opens on the saved destinations.
  const [dests, setDests] = useMyDestinations();
  const [picked, setPicked] = useState<CountryCode[] | null>(initialCountries.length ? initialCountries : null);
  const active = picked ?? (syncUrl ? dests : NONE);
  const setActive = (codes: CountryCode[]) => {
    if (syncUrl) {
      // Drop a ?c= link's selection so the chips follow the saved stops again, including ones added in the trip checker.
      setPicked(null);
      setDests(codes);
    } else {
      setPicked(codes);
    }
  };
  const activeSet = useMemo(() => new Set(active), [active]);
  const query = rawQuery.trim();
  const searchRef = useRef<HTMLInputElement>(null);

  // Mirror state into the URL. replaceState keeps history clean and skips a router round-trip;
  // typing is debounced.
  const firstRun = useRef(true);
  useEffect(() => {
    if (!syncUrl) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const t = setTimeout(() => {
      const url = new URL(window.location.href);
      if (query) url.searchParams.set('q', query);
      else url.searchParams.delete('q');
      const codes = COUNTRIES.filter((c) => activeSet.has(c.code)).map((c) => c.code);
      if (codes.length) url.searchParams.set('c', codes.join(','));
      else url.searchParams.delete('c');
      if (symptomId) url.searchParams.set('s', symptomId);
      else url.searchParams.delete('s');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }, 250);
    return () => clearTimeout(t);
  }, [query, activeSet, symptomId, syncUrl]);

  // "/" focuses search, like most search-first sites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || t.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The view tabs narrow the browsing list; a search always looks through every medicine.
  const [view, setView] = useState<View>('essentials');
  const current = VIEWS.find((v) => v.id === view)!;
  // A symptom narrows the travel essentials further. It is offered only while browsing them.
  const bySymptom = view === 'essentials' && !query;
  const symptom = bySymptom ? getSymptom(symptomId) : undefined;
  const results = useMemo(
    () =>
      DRUGS.filter((drug) => !!query || (symptom ? !!drug.symptoms?.includes(symptom.id) : current.matches(drug)))
        .map((drug) => ({ drug, match: drugMatches(drug, query) }))
        .filter((r) => r.match.matches)
        .map((r) => ({ ...r, countries: visibleCountries(r.match, query, activeSet) })),
    [query, activeSet, current, symptom],
  );
  const grouped = bySymptom && !symptom;

  const { meds } = useMyMeds();
  const [s1, s2, s3] = stepStates([!!query, active.length > 0, meds.length > 0]);

  // The strip beside the headline follows the trip checker; the numbered labels below follow the search.
  const [c1, c2, c3] = stepStates([meds.length > 0, active.length > 0, false]);

  const shouldOpen = !!query || active.length > 0;
  const filtering = !!query || active.length > 0;

  return (
    <>
      <section className="guilloche text-navy-foreground no-print relative overflow-hidden pb-10">
        <div className={`${CONTAINER} pt-8 sm:pt-12`}>
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-10">
          <div>
          <p className="text-gold mb-3 font-mono text-[0.68rem] tracking-[0.3em] uppercase">
            {DRUGS.length} medicines · {COUNTRIES.length} destinations
          </p>
          <h1 className="font-heading max-w-2xl text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-5xl">
            Can you bring <span className="text-gold">your medicine?</span>
          </h1>
          <p className="text-navy-foreground/75 mt-4 max-w-xl text-[0.95rem] leading-relaxed text-pretty">
            Check each medicine against the rules of every country on your trip: how much you can bring and what to
            carry. Then see what to ask for at the pharmacy.
          </p>
          <TripChecker className="mt-6" />

          </div>
          {/* Overview beside the headline on wide screens; on smaller screens the numbered labels carry the steps. */}
          <StepStrip
            tone="navy"
            vertical
            className="mt-2 hidden rounded-xl border border-white/12 bg-white/5 p-4 backdrop-blur-[1px] lg:block"
            steps={[
              { title: 'Add your medicines', hint: 'A brand or generic you take, e.g. Zoloft', state: c1 },
              { title: 'Add every stop', hint: 'Layovers count too', state: c2 },
              { title: 'Check your trip', hint: 'See what you can bring, and what to ask for there', state: c3 },
            ]}
          />
          </div>

          <h2 className="font-heading mt-10 text-xl font-bold">Or look up what to ask for</h2>
          <label htmlFor="search" className="text-navy-foreground mt-3 mb-2.5 flex items-center gap-2 text-sm font-semibold">
            <StepNumber n={1} state={s1} tone="navy" />
            Search a medicine you take
          </label>
          <div className="relative max-w-2xl">
            <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2" />
            <Input
              ref={searchRef}
              id="search"
              type="text"
              value={rawQuery}
              onChange={(e) => setRawQuery(e.target.value)}
              placeholder="Try “Claritin” or “Japan”"
              autoComplete="off"
              spellCheck={false}
              aria-describedby="search-hint"
              className="bg-card text-card-foreground dark:bg-card h-14 rounded-xl border-0 pr-12 pl-12 text-base shadow-lg md:text-base"
            />
            {rawQuery ? (
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground absolute top-1/2 right-3 -translate-y-1/2"
                onClick={() => {
                  setRawQuery('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <XIcon />
              </Button>
            ) : (
              <kbd className="text-muted-foreground bg-muted pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 rounded border px-1.5 font-mono text-xs sm:block">
                /
              </kbd>
            )}
          </div>

          <p id="search-hint" className="text-navy-foreground/60 mt-2 text-xs">
            A brand from any country (Claritin, Clarityne), the generic (loratadine), or a country name.
          </p>

          <div className="mt-6">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <p id="dest-label" className="text-navy-foreground flex items-center gap-2 text-sm font-semibold">
                <StepNumber n={2} state={s2} tone="navy" />
                Where are you headed?
              </p>
              {active.length > 0 && (
                <button
                  type="button"
                  className="text-gold -my-2 py-2 font-mono text-[0.68rem] tracking-wider uppercase underline-offset-4 hover:underline"
                  onClick={() => setActive([])}
                >
                  Clear ({active.length})
                </button>
              )}
            </div>
            <ToggleGroup
              type="multiple"
              value={active}
              onValueChange={(v) => setActive(v as CountryCode[])}
              spacing={2}
              className="-mx-4 w-[calc(100%+2rem)] flex-nowrap overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:w-full sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
              aria-labelledby="dest-label"
            >
              {COUNTRIES.map((co) => (
                <ToggleGroupItem
                  key={co.code}
                  value={co.code}
                  aria-label={co.name}
                  className="text-navy-foreground/90 hover:text-navy-foreground data-[state=on]:bg-gold data-[state=on]:text-navy h-9 gap-2 rounded-full border border-white/15 bg-white/5 px-3 text-[0.8rem] hover:bg-white/12 data-[state=on]:border-transparent"
                >
                  <Flag code={co.code} className="h-3.5" />
                  {co.name}
                  {isInProgress(co.code) && <ConstructionIcon className="size-3.5 opacity-80" aria-label="work in progress" />}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {active.length > 0 && (
              <p className="text-navy-foreground/80 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem]">
                <span>Full country guide:</span>
                {active.map((code) => {
                  const co = getCountry(code);
                  return co && (
                    <Link key={code} href={`/country/${co.slug}`} className="text-gold -my-2 py-2 font-medium underline underline-offset-4">
                      All medicines in {co.name}
                    </Link>
                  );
                })}
              </p>
            )}
            {active.some(isInProgress) && (
              <InProgressBanner onNavy className="mt-3">
                {active.filter(isInProgress).map((code) => getCountry(code)?.name).join(', ')}: not yet checked against
                the official medicines registry. Confirm with a local pharmacist.
              </InProgressBanner>
            )}
          </div>
        </div>
      </section>

      <section className={`${CONTAINER} pt-6`} aria-label="Results">
        <div className="no-print bg-card mb-5 flex items-start gap-3 rounded-xl border px-4 py-3 shadow-sm">
          <StepNumber n={3} state={s3} />
          <p className="text-sm leading-snug">
            <span className="font-semibold">Ask for the local name. </span>
            <span className="text-muted-foreground">
              {filtering ? (
                <>
                  Show the pharmacist the name after <span className="text-foreground font-mono text-[0.7rem] tracking-[0.12em] uppercase">Ask for</span>.
                  Taking it on your trip? Tap <span className="text-foreground font-medium">Add to travel card</span> to build a printable card.
                </>
              ) : (
                <>Open any medicine below to see what it&apos;s called in each country, or use steps 1 and 2 to narrow the list.</>
              )}
            </span>
          </p>
        </div>
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={(v) => v && setView(v as View)}
          spacing={2}
          aria-label="Which medicines to list"
          className="no-print mb-4 flex-wrap"
        >
          {VIEWS.map((v) => (
            <ToggleGroupItem
              key={v.id}
              value={v.id}
              className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground h-9 gap-2 rounded-full border px-3.5 text-[0.8rem] data-[state=on]:border-transparent"
            >
              {v.label}
              <span className="font-mono text-[0.7rem] opacity-70">{v.count}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {bySymptom && (
          <div className="no-print mb-5">
            <p id="symptom-label" className="mb-2 text-sm font-semibold">What do you need it for?</p>
            <ToggleGroup
              type="single"
              value={symptomId}
              onValueChange={setSymptomId}
              spacing={2}
              aria-labelledby="symptom-label"
              className="-mx-4 w-[calc(100%+2rem)] flex-nowrap overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:w-full sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
            >
              {SYMPTOMS.map((s) => (
                <ToggleGroupItem
                  key={s.id}
                  value={s.id}
                  className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground h-9 shrink-0 rounded-full border px-3 text-[0.8rem] data-[state=on]:border-transparent"
                >
                  {s.title}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        )}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground font-mono text-xs tracking-wide" aria-live="polite">
            {query
              ? `${results.length} of ${DRUGS.length} medicines match “${query}”`
              : `${results.length} ${symptom ? `medicine${results.length === 1 ? '' : 's'} for ${symptom.title.toLowerCase()}` : view === 'essentials' ? 'travel essentials' : view === 'other' ? 'other medicines' : 'medicines'}${
                  active.length ? ` · ${active.length} destination${active.length > 1 ? 's' : ''}` : ''
                }`}
          </p>
          <div className="no-print flex items-center gap-1">
            <SourcesToggle />
            <PrintButton />
          </div>
        </div>

        <div id="list" className="grid gap-4">
          {results.length === 0 ? (
            <div className="bg-card rounded-2xl border border-dashed p-10 text-center">
              <p className="font-heading text-lg font-semibold">No matches</p>
              <p className="text-muted-foreground mt-1 text-sm">Try a different brand, generic name, or destination.</p>
              <UsNameHint query={query} onMatch={(f) => setCoveredFor(f ? normaliseQuery(query) : null)} onSearch={setRawQuery} />
              {showNotCovered(query, coveredFor) && <NotCoveredYet query={query} className="mt-6 border-t pt-6" />}
            </div>
          ) : grouped ? (
            KIT_GROUPS.map((group) => {
              const items = results.filter((r) => r.drug.kit === group.id);
              if (items.length === 0) return null;
              return (
                <section key={group.id} aria-labelledby={`kit-${group.id}`} className="grid gap-4 not-first:mt-4">
                  <div className="border-b pb-2">
                    <h2 id={`kit-${group.id}`} className="font-heading text-lg font-bold tracking-tight">
                      {group.title} <span className="text-muted-foreground font-mono text-xs font-normal">{items.length}</span>
                    </h2>
                    <p className="text-muted-foreground text-sm">{group.hint}</p>
                  </div>
                  {items.map(({ drug, match, countries }) => (
                    <DrugEntry key={drug.id} drug={drug} countries={countries} query={query} open={shouldOpen} countryHits={match.countryHits} />
                  ))}
                </section>
              );
            })
          ) : (
            results.map(({ drug, match, countries }) => (
              <DrugEntry
                key={drug.id}
                drug={drug}
                countries={countries}
                query={query}
                open={shouldOpen}
                countryHits={match.countryHits}
              />
            ))
          )}
        </div>
      </section>
    </>
  );
}
