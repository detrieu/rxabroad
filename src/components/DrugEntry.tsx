import Link from 'next/link';
import { ChevronDownIcon } from 'lucide-react';
import { entryFor, hasName, isSafeSource, statusMeta, type Country, type CountryCode, type CountryEntry, type Drug } from '@/data';
import { carryRuleFor } from '@/data/carry-rules';
import { carryLead, noRuleText } from '@/lib/carry-page';
import { hasThreshold } from '@/lib/threshold';
import { cn } from '@/lib/utils';
import { Flag } from './Flag';
import { Highlight } from './Highlight';
import { LazyDetails } from './LazyDetails';
import { inkClass, StatusPill } from './StatusPill';
import { EntryBadges } from './EntryBadges';
import { AddMedButton } from './AddMedButton';
import { PharmacistNote } from './PharmacistNote';
import { ReportProblem } from './ReportProblem';
import { ThresholdCalculator } from './ThresholdCalculator';
import { VerdictBadge } from './VerdictBadge';

type CountryHits = Partial<Record<CountryCode, true>>;

interface DrugEntryProps {
  drug: Drug;
  countries: readonly Country[];
  query?: string;
  open?: boolean;
  countryHits?: CountryHits;
}

/** A drug as a boarding pass: body (name, class, visa strip) + stub; opens to the destination table, which renders on first open. Client only. */
export function DrugEntry({ drug, countries, query, open, countryHits }: DrugEntryProps) {
  const single = countries.length === 1 ? countries[0] : null;
  const singleEntry = single ? entryFor(drug, single.code) : null;

  return (
    <LazyDetails
      className="ticket group bg-card text-card-foreground overflow-hidden rounded-2xl border shadow-sm transition-shadow open:shadow-md hover:shadow-md"
      open={open}
      summary={
        <summary className="flex cursor-pointer list-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <div className="min-w-0 flex-1 p-4 sm:p-5">
            <div className="text-muted-foreground flex items-center gap-2 font-mono text-[0.65rem] tracking-[0.16em] uppercase">
              <span className="truncate">{drug.cls}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{drug.atc}</span>
            </div>
            <h2 className="font-heading mt-1 text-[1.6rem] leading-tight font-bold tracking-tight">
              <Link href={`/drug/${drug.id}`} className="hover:text-primary decoration-gold underline-offset-4 hover:underline">
                <Highlight text={drug.generic} query={query} />
              </Link>
            </h2>
            {drug.usAlt && (
              <p className="text-muted-foreground text-sm">
                <Highlight text={drug.usAlt} query={query} />
              </p>
            )}
            <VisaStrip drug={drug} countries={countries} />
            <AddMedButton drugId={drug.id} generic={drug.generic} className="mt-4" />
          </div>

          <div className="perforation hidden w-40 shrink-0 flex-col items-center justify-center gap-2 px-4 py-5 text-center sm:flex">
            {single && singleEntry ? (
              <>
                <span className="flex items-center gap-1.5 font-mono text-[0.65rem] tracking-[0.16em] uppercase">
                  <Flag code={single.code} /> {single.code}
                </span>
                {/* The stub is narrow: let long labels ("No Rx: Ask Pharmacist") wrap inside it instead of spilling past its edges. */}
                <StatusPill status={singleEntry.status} size="sm" className="max-w-full justify-center text-center leading-[1.3] whitespace-normal" />
              </>
            ) : (
              <>
                <span className="text-muted-foreground font-mono text-[0.6rem] tracking-[0.2em] uppercase">Destinations</span>
                <span className="font-heading text-3xl leading-none font-bold tabular-nums">{countries.length}</span>
              </>
            )}
            <ChevronDownIcon className="text-muted-foreground size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </div>
          <ChevronDownIcon className="text-muted-foreground m-4 size-5 shrink-0 transition-transform group-open:rotate-180 sm:hidden" aria-hidden="true" />
        </summary>
      }
    >
      {() => (
        <div className="perforation-h">
          <DrugTable drug={drug} countries={countries} query={query} countryHits={countryHits} />
        </div>
      )}
    </LazyDetails>
  );
}

/** The id of a country's row, unique even when many drugs' tables share a page. */
export const countryRowId = (drugId: string, countrySlug: string) => `${drugId}-${countrySlug}`;

/** One small flag per destination, underlined in that country's stamp ink: a status overview at a glance. */
export function VisaStrip({ drug, countries, linkRows = false }: { drug: Drug; countries: readonly Country[]; linkRows?: boolean }) {
  if (countries.length <= 1) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Status by destination">
      {countries.map((co) => {
        const e = entryFor(drug, co.code);
        const label = `${co.name}: ${statusMeta(e.status).label}`;
        const content = (
          <>
            <Flag code={co.code} className="h-3.5" />
            <span className="h-[3px] w-full rounded-full bg-(--ink)" />
            <span className="sr-only">{label}</span>
          </>
        );
        return linkRows ? (
          <li key={co.code} title={label} className={inkClass(e.status)}>
            <a
              href={`#${countryRowId(drug.id, co.slug)}`}
              className="flex flex-col items-center gap-[3px] rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {content}
            </a>
          </li>
        ) : (
          <li key={co.code} title={label} className={cn('flex flex-col items-center gap-[3px]', inkClass(e.status))}>
            {content}
          </li>
        );
      })}
    </ul>
  );
}

interface DrugTableProps {
  drug: Drug;
  countries: readonly Country[];
  query?: string;
  countryHits?: CountryHits;
  showCarry?: boolean;
}

export function DrugTable({ drug, countries, query, countryHits = {}, showCarry = false }: DrugTableProps) {
  if (countries.length === 0) {
    return <p className="text-muted-foreground px-5 py-6 text-sm italic">No destinations match the current search and filters.</p>;
  }
  return (
    <div role="table" aria-label={`${drug.generic} by destination`} className="pb-2">
      <div role="row" className="sr-only">
        <span role="columnheader">Destination</span>
        <span role="columnheader">Ask for</span>
        <span role="columnheader">Status</span>
      </div>
      {countries.map((co) => (
        <CountryRow key={co.code} drug={drug} country={co} query={query} isMatch={!!countryHits[co.code]} showCarry={showCarry} />
      ))}
    </div>
  );
}

function CountryRow({
  drug, country, query, isMatch, showCarry,
}: { drug: Drug; country: Country; query?: string; isMatch: boolean; showCarry: boolean }) {
  const entry = entryFor(drug, country.code);
  const carry = showCarry ? carryRuleFor(drug, country.code, entry) : null;
  const rule = carry?.rule;
  const lead = carry && carryLead(carry);
  const noRule = carry && noRuleText(carry);
  return (
    <div
      role="row"
      id={countryRowId(drug.id, country.slug)}
      className={cn(
        'scroll-mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-t px-4 py-3.5 [.sr-only+&]:border-t-0 sm:grid-cols-[10.5rem_minmax(0,1fr)_7.5rem] sm:px-5',
        isMatch && 'bg-mark/25',
      )}
    >
      <span role="cell" className="flex min-w-0 items-center gap-2 text-sm font-medium">
        <Flag code={country.code} className="h-4" />
        <Link href={`/country/${country.slug}`} className="-my-1.5 truncate py-1.5 underline-offset-4 hover:underline">
          <Highlight text={country.name} query={query} />
        </Link>
      </span>
      <span role="cell" className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:row-start-auto">
        <span className="text-muted-foreground mr-2 font-mono text-[0.6rem] tracking-[0.16em] uppercase">Ask for</span>
        <span className={hasName(entry) ? 'font-semibold' : 'text-muted-foreground'}><Highlight text={entry.brand} query={query} /></span>
        <EntryBadges entry={entry} />
        <LocalName entry={entry} />
      </span>
      {/* On wide screens the stamp sits in a fixed column whose centre lines up with the stamp in the ticket stub above. */}
      <span role="cell" className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto sm:flex sm:w-full sm:justify-center">
        <StatusPill status={entry.status} className="sm:max-w-full sm:justify-center sm:text-center sm:leading-[1.3] sm:whitespace-normal" />
      </span>
      {entry.note && <p className="text-muted-foreground col-span-full text-[0.82rem] leading-relaxed">{entry.note}</p>}
      {entry.pharmacistNote && <PharmacistNote note={entry.pharmacistNote} className="col-span-full" />}
      {lead && (lead.verdict || lead.dayLimit) && (
        <div className="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1">
          {lead.verdict && <VerdictBadge verdict={lead.verdict} />}
          {lead.dayLimit && <p className="text-[0.82rem] font-semibold leading-snug">{lead.dayLimit}</p>}
        </div>
      )}
      {noRule && <p className="text-muted-foreground col-span-full text-[0.82rem] leading-relaxed">{noRule}</p>}
      {rule && hasThreshold(rule.thresholdMg) && <ThresholdCalculator thresholdMg={rule.thresholdMg} needs={rule.thresholdNeeds} className="col-span-full" />}
      <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-1">
        <SourceLink source={entry.source ?? entry.verified?.url ?? null} />
        <Link
          href={`/drug/${drug.id}/${country.slug}`}
          className="text-primary font-mono text-[0.68rem] underline decoration-dotted underline-offset-4 hover:decoration-solid"
        >
          Details →
        </Link>
        <ReportProblem drugId={drug.id} generic={drug.generic} country={country.code} countryName={country.name} />
      </div>
    </div>
  );
}

/** The generic name as a local pharmacist knows it, for when the brand isn't in stock. */
export function LocalName({ entry }: { entry: CountryEntry }) {
  if (!entry.localName) return null;
  return (
    <span className="text-muted-foreground block text-[0.78rem]">
      Generic name here: <span className="text-foreground">{entry.localName}</span>
    </span>
  );
}

export function SourceLink({ source }: { source: string | null }) {
  if (!isSafeSource(source)) return null;
  let host = source;
  try { host = new URL(source).hostname.replace(/^www\./, ''); } catch { /* keep raw */ }
  return (
    <a
      className="source-link text-primary col-span-full w-fit font-mono text-[0.68rem] underline decoration-dotted underline-offset-4 hover:decoration-solid"
      href={source}
      target="_blank"
      rel="noopener noreferrer"
    >
      Source: {host} ↗
    </a>
  );
}
