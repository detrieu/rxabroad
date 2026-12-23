import Link from 'next/link';
import type { ReactNode } from 'react';
import { PlaneIcon, Trash2Icon } from 'lucide-react';
import { bannerNote, entryFor, hasName, isInProgress, type Country, type CountryEntry, type Drug } from '@/data';
import { CAUTION_TEXT, carryRuleFor } from '@/data/carry-rules';
import { noRuleText } from '@/lib/carry-page';
import { carryVerdict } from '@/lib/carry-verdict';
import { evidenceFor } from '@/lib/evidence';
import { formatDate } from '@/lib/dates';
import { carryRowLines, daysLabel, type Trip } from '@/lib/trip-check';
import { Button } from '@/components/ui/button';
import { BRINGING_ANCHOR, hasBringingGuide } from './BringingGuide';
import { CautionBox } from './CautionBox';
import { LocalName } from './DrugEntry';
import { Flag } from './Flag';
import { InProgressBanner } from './InProgressBanner';
import { StatusPill } from './StatusPill';
import { PassportStamp } from './PassportStamp';
import { PharmacistNote } from './PharmacistNote';
import { ShowPharmacist } from './ShowPharmacist';
import { VerdictBadge } from './VerdictBadge';

interface TravelPassProps {
  country: Country | null;
  leg: number;
  legs: number;
  drugs: Drug[];
  onRemove: (id: string) => void;
  layover: boolean;
  trip: Trip;
}

export function TravelPass({ country, leg, legs, drugs, onRemove, layover, trip }: TravelPassProps) {
  const headingId = `card-heading-${country?.code ?? 'empty'}`;
  return (
    <section aria-labelledby={headingId} className="travel-card ticket bg-card overflow-hidden rounded-2xl border shadow-md">
      <header className="guilloche text-navy-foreground flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 py-3">
        <span className="text-gold font-heading flex items-center gap-2 text-sm font-bold tracking-[0.2em] whitespace-nowrap uppercase">
          <PlaneIcon className="size-4 -rotate-45" /> Rx Abroad
        </span>
        <h2 id={headingId} className="font-mono text-[0.65rem] tracking-[0.25em] uppercase">
          <span className="whitespace-nowrap">{country ? `${country.name} card` : 'Travel meds card'}</span>
          {/* The space sits outside each no-wrap piece, so the heading can break between pieces on a narrow card. */}
          {legs > 1 && <>{' '}<span className="text-gold whitespace-nowrap">· Leg {leg} of {legs}</span></>}
          {layover && <>{' '}<span className="text-gold whitespace-nowrap">· Layover</span></>}
        </h2>
      </header>

      <div className="flex">
        <div className="min-w-0 flex-1">
          <dl className="grid grid-cols-2 gap-4 border-b px-5 py-4 sm:grid-cols-3">
            <Field label="Destination">
              {country ? (
                <span className="flex items-center gap-2"><Flag code={country.code} /> {country.name}</span>
              ) : '—'}
            </Field>
            <Field label="Medicines">{drugs.length || '—'}</Field>
            <Field label="Show to" className="hidden sm:block">Pharmacist</Field>
            <Field label="Departs">{trip.depart ? formatDate(trip.depart) : '—'}</Field>
            <Field label="Trip">{trip.days ? daysLabel(trip.days) : '—'}</Field>
          </dl>
          {country && drugs.length > 0 && (
            <div className="no-print border-b px-5 py-3"><ShowPharmacist country={country} drugs={drugs} /></div>
          )}
          {country && isInProgress(country.code) && (
            <div className="border-b px-5 py-3"><InProgressBanner>{bannerNote(country)}</InProgressBanner></div>
          )}

          {!country || drugs.length === 0 ? (
            <p className="text-muted-foreground px-5 py-10 text-center text-sm">
              {!country && drugs.length === 0
                ? 'Pick your destinations and the medicines you take. Your cards appear here, ready to print.'
                : !country
                  ? 'Now choose one or more destinations to see what to ask for there.'
                  : `Add the medicines you take to see what to ask for in ${country.name}.`}
            </p>
          ) : (
            <ol>
              {drugs.map((drug) => (
                <CarryRow key={drug.id} drug={drug} country={country} onRemove={onRemove} trip={trip} />
              ))}
            </ol>
          )}
        </div>

        {/* Stub */}
        <div className="perforation hidden w-44 shrink-0 flex-col items-center gap-3 px-4 py-5 text-center sm:flex">
          <span className="text-muted-foreground font-mono text-[0.6rem] tracking-[0.2em] uppercase">
            {legs > 1 ? `Leg ${leg} · To` : 'To'}
          </span>
          <span className="font-heading text-5xl leading-none font-extrabold tracking-tight">{country?.code ?? '—'}</span>
          {country && <Flag code={country.code} className="h-6" />}
          <span className="text-muted-foreground font-mono text-[0.6rem] tracking-[0.2em] uppercase">
            {drugs.length} med{drugs.length === 1 ? '' : 's'}
          </span>
          {country && <PassportStamp country={country} leg={leg} legs={legs} className="mt-auto" />}
        </div>
      </div>

      <p className="text-muted-foreground border-t border-dashed px-5 py-3 text-[0.72rem]">
        Rx Abroad. Not medical or legal advice. Confirm with a local pharmacist or doctor.
      </p>
    </section>
  );
}

/** The card's one-line evidence note, decided by the same rule as the badges on the drug list. */
export function EvidenceLine({ entry }: { entry: CountryEntry }) {
  const evidence = evidenceFor(entry);
  if (evidence.kind === 'verified') return <p className="text-ink-otc mt-1.5 text-xs">Registry-verified: {evidence.verified.registry}.</p>;
  if (evidence.kind === 'reviewed') return <p className="text-primary mt-1.5 text-xs">Pharmacist-reviewed.</p>;
  if (evidence.confidence === 'high') return null;
  return (
    <p className="text-ink-mixed mt-1.5 text-xs">
      {evidence.confidence === 'low' ? 'Unconfirmed. Check with a local pharmacist.' : 'General market knowledge, not registry-checked.'}
    </p>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-muted-foreground font-mono text-[0.6rem] tracking-[0.2em] uppercase">{label}</dt>
      <dd className="font-heading mt-0.5 text-base font-semibold">{children}</dd>
    </div>
  );
}

function CarryRow({ drug, country, onRemove, trip }: { drug: Drug; country: Country; onRemove: (id: string) => void; trip: Trip }) {
  const entry = entryFor(drug, country.code);
  const { rule, caution, kind } = carryRuleFor(drug, country.code, entry);
  const verdict = carryVerdict({ rule, caution, kind });
  const noRule = noRuleText({ rule, caution, kind });
  const badge = verdict && <VerdictBadge verdict={verdict} className="mt-2 block w-fit" />;
  return (
    <li className="travel-card__row border-t px-5 py-4 first:border-t-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-48">
          <Link href={`/drug/${drug.id}/${country.slug}`} className="font-heading text-lg font-bold underline-offset-4 hover:underline">
            {drug.generic}
          </Link>
          {drug.usAlt && <p className="text-muted-foreground text-xs">{drug.usAlt}</p>}
        </div>
        <span className="shrink-0"><StatusPill status={entry.status} /></span>
      </div>
      <p className="mt-2 text-base">
        <span className="text-muted-foreground mr-2 font-mono text-[0.6rem] tracking-[0.16em] uppercase">Ask for</span>
        <span className={hasName(entry) ? 'font-semibold' : 'text-muted-foreground'}>{entry.brand}</span>
      </p>
      <LocalName entry={entry} />
      {entry.note && <p className="text-muted-foreground mt-1 text-[0.82rem] leading-relaxed">{entry.note}</p>}
      {entry.pharmacistNote && <PharmacistNote note={entry.pharmacistNote} className="mt-1" />}
      {caution && (
        <>
          {badge}
          <CautionBox caution={caution} className="mt-2 py-2 text-[0.8rem] leading-snug">
              {rule?.text ?? CAUTION_TEXT[caution]}
              {rule?.source && (
                <>
                  {' '}
                  <a href={rule.source} target="_blank" rel="noopener noreferrer" className="no-print underline underline-offset-2">
                    Official rule
                  </a>
                </>
              )}
              {rule && hasBringingGuide(country.code) && (
                <>
                  {' · '}
                  <Link href={`/country/${country.slug}#${BRINGING_ANCHOR}`} className="no-print underline underline-offset-2">
                    Details
                  </Link>
                </>
              )}
          </CautionBox>
        </>
      )}
      {!caution && kind === 'default' && rule && (
        <>
          {badge}
          <CautionBox caution="DEFAULT" className="mt-2 py-2 text-[0.8rem] leading-snug">{rule.text}</CautionBox>
        </>
      )}
      {noRule && <CautionBox caution="DEFAULT" className="mt-2 py-2 text-[0.8rem] leading-snug">{noRule}</CautionBox>}
      {carryRowLines({ rule, caution, kind }, trip).map((line) => (
        <p key={line.kind} className="mt-2 text-[0.8rem] font-semibold leading-snug">
          {line.text}
        </p>
      ))}
      <EvidenceLine entry={entry} />
      <Button
        variant="outline"
        className="travel-card__remove no-print hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20 mt-3"
        onClick={() => onRemove(drug.id)}
        aria-label={`Remove ${drug.generic} from my travel card`}
      >
        <Trash2Icon /> Remove
      </Button>
    </li>
  );
}
