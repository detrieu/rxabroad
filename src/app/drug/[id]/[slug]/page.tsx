import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  COUNTRIES, bannerNote, entryFor, entryForCountry, getCountryBySlug, getDrug, hasName, isInProgress,
} from '@/data';
import { STATUS_DESCRIPTION } from '@/data/status';
import { CAUTION_TEXT, carryRuleFor, hasCarryAnswer } from '@/data/carry-rules';
import { carryLead, drugInCountryMeta, noRuleText, ruleCheckedLine } from '@/lib/carry-page';
import { REVIEWED, TIPS, evidenceFor, whatWasChecked } from '@/lib/evidence';
import { isIndexable } from '@/lib/indexing';
import { drugInCountryJsonLd } from '@/lib/json-ld';
import { drugCountryStaticParams } from '@/lib/static-params';
import { cn } from '@/lib/utils';
import { AddMedButton } from '@/components/AddMedButton';
import { BRINGING_ANCHOR, hasBringingGuide } from '@/components/BringingGuide';
import { CautionBox } from '@/components/CautionBox';
import { EntryBadges } from '@/components/EntryBadges';
import { LocalName, SourceLink } from '@/components/DrugEntry';
import { Flag } from '@/components/Flag';
import { JsonLd } from '@/components/JsonLd';
import { InProgressBanner } from '@/components/InProgressBanner';
import { CONTAINER } from '@/components/Masthead';
import { PageHero } from '@/components/PageHero';
import { PharmacistNote } from '@/components/PharmacistNote';
import { ReportProblem } from '@/components/ReportProblem';
import { StatusPill } from '@/components/StatusPill';
import { VerdictBadge } from '@/components/VerdictBadge';
import { formatDate } from '@/lib/dates';

export const dynamicParams = false;

export function generateStaticParams() {
  return drugCountryStaticParams();
}

async function load(params: PageProps<'/drug/[id]/[slug]'>['params']) {
  const { id, slug } = await params;
  const drug = getDrug(id);
  const country = getCountryBySlug(slug);
  return drug && country ? { drug, country, entry: entryForCountry(drug, country) } : null;
}

export async function generateMetadata({ params }: PageProps<'/drug/[id]/[slug]'>): Promise<Metadata> {
  const page = await load(params);
  if (!page) return {};
  const { drug, country, entry } = page;
  const carry = carryRuleFor(drug, country.code, entry);
  return {
    ...drugInCountryMeta(drug, country, entry, carry),
    alternates: { canonical: `/drug/${drug.id}/${country.slug}` },
    twitter: { card: 'summary_large_image' },
    ...(isIndexable(drug, country) ? {} : { robots: { index: false, follow: true } }),
  };
}

const SECTION = 'bg-card text-card-foreground rounded-2xl border p-5 shadow-sm';
const SECTION_LABEL = 'text-muted-foreground mb-3 font-mono text-[0.65rem] tracking-[0.2em] uppercase';

function QuickFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground font-mono text-[0.6rem] tracking-[0.16em] uppercase">{label}</dt>
      <dd className="mt-1 text-[0.9rem] leading-snug font-medium">{children}</dd>
    </div>
  );
}

export default async function DrugInCountryPage({ params }: PageProps<'/drug/[id]/[slug]'>) {
  const page = await load(params);
  if (!page) notFound();
  const { drug, country, entry } = page;
  const meaning = STATUS_DESCRIPTION.find((s) => s.status === entry.status)?.text;
  const carry = carryRuleFor(drug, country.code, entry);
  const { rule, caution } = carry;
  const questionFirst = hasCarryAnswer(carry);
  const lead = carryLead(carry);
  const noRule = noRuleText(carry);
  const checkedLine = ruleCheckedLine(rule);
  const evidence = evidenceFor(entry);
  const tip = TIPS[entry.confidence];
  const others = COUNTRIES.filter((c) => c.code !== country.code);

  return (
    <main>
      <JsonLd data={drugInCountryJsonLd(drug, country, entry, { questionFirst, ruleCheckedAt: rule?.checkedAt })} />
      <PageHero
        eyebrow={
          <>
            <Link href={`/country/${country.slug}`} className="underline-offset-4 hover:underline">{country.name}</Link>
            {' · '}
            <Link href={`/drug/${drug.id}`} className="underline-offset-4 hover:underline">{drug.cls}</Link>
          </>
        }
        title={
          questionFirst ? (
            <span className="flex flex-wrap items-center gap-x-4">
              <span>Can you bring {drug.generic}</span> <span className="text-navy-foreground/70 flex items-center gap-3 font-bold">into <Flag code={country.code} className="h-[0.7em]" /> {country.name}?</span>
            </span>
          ) : (
            <span className="flex flex-wrap items-center gap-x-4">
              {drug.generic} <span className="text-navy-foreground/70 flex items-center gap-3 font-bold">in <Flag code={country.code} className="h-[0.7em]" /> {country.name}</span>
            </span>
          )
        }
        aside={<AddMedButton drugId={drug.id} generic={drug.generic} className="bg-card text-card-foreground dark:bg-card" />}
      >
        {drug.usAlt && <p className="text-gold/90 font-medium">{drug.usAlt}</p>}
      </PageHero>

      <div className={`${CONTAINER} grid gap-5 pt-6`}>
        {isInProgress(country.code) && (
          <div className="bg-card rounded-xl shadow-sm"><InProgressBanner>{bannerNote(country)}</InProgressBanner></div>
        )}

        {questionFirst && (
          <section aria-labelledby="rule-heading" className={SECTION}>
            <h2 id="rule-heading" className={SECTION_LABEL}>The rule</h2>
            {(lead.verdict || lead.dayLimit) && (
              <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
                {lead.verdict && <VerdictBadge verdict={lead.verdict} />}
                {lead.dayLimit && <p className="text-[0.9rem] font-semibold">{lead.dayLimit}</p>}
              </div>
            )}
            {rule && (rule.permit !== undefined || rule.maxSupply || rule.documents) && (
              <dl className="mb-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
                {rule.permit !== undefined && <QuickFact label="Permit before you travel">{typeof rule.permit === 'string' ? rule.permit : rule.permit ? 'Yes' : 'No'}</QuickFact>}
                {rule.maxSupply && <QuickFact label="Most you can bring">{rule.maxSupply}</QuickFact>}
                {rule.documents && <QuickFact label="Carry">{rule.documents}</QuickFact>}
              </dl>
            )}
            <CautionBox caution={caution ?? 'DEFAULT'} className="py-2.5 text-[0.88rem] leading-snug">
              {rule?.text ?? (caution ? CAUTION_TEXT[caution] : null)}
              {rule?.source && (
                <>
                  {' '}
                  <a href={rule.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Official rule</a>
                </>
              )}
            </CautionBox>
            {hasBringingGuide(country.code) && (
              <Link href={`/country/${country.slug}#${BRINGING_ANCHOR}`} className="text-primary mt-3 inline-block text-sm underline underline-offset-4">
                How to bring medicines into {country.name}
              </Link>
            )}
            {checkedLine && <p className="text-muted-foreground mt-3 text-xs">{checkedLine}</p>}
          </section>
        )}

        {noRule && (
          <section aria-labelledby="no-rule-heading" className={SECTION}>
            <h2 id="no-rule-heading" className={SECTION_LABEL}>Bringing your own</h2>
            <CautionBox caution="DEFAULT" className="py-2.5 text-[0.88rem] leading-snug">{noRule}</CautionBox>
          </section>
        )}

        <section aria-label="What to ask for" className="ticket bg-card text-card-foreground overflow-hidden rounded-2xl border shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 p-5">
            <div className="min-w-0 flex-1 basis-64">
              <p className="text-muted-foreground font-mono text-[0.6rem] tracking-[0.16em] uppercase">Ask for</p>
              <p className={cn('font-heading mt-1 text-2xl leading-snug', hasName(entry) ? 'font-bold' : 'text-muted-foreground font-semibold')}>
                {entry.brand}
                <EntryBadges entry={entry} />
              </p>
              <LocalName entry={entry} />
            </div>
            <div className="max-w-64 shrink-0 sm:text-right">
              <StatusPill status={entry.status} />
              {meaning && <p className="text-muted-foreground mt-2 text-[0.8rem] leading-snug">{meaning}</p>}
            </div>
          </div>
          {entry.note && <p className="border-t px-5 py-4 text-[0.92rem] leading-relaxed">{entry.note}</p>}
          {entry.pharmacistNote && <PharmacistNote note={entry.pharmacistNote} block />}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-5 py-3">
            <SourceLink source={entry.source ?? entry.verified?.url ?? null} />
            <ReportProblem drugId={drug.id} generic={drug.generic} country={country.code} countryName={country.name} />
          </div>
        </section>

        <section aria-labelledby="checked-heading" className={SECTION}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="checked-heading" className={cn(SECTION_LABEL, 'mb-0')}>How this was checked</h2>
            <Link href="/how-we-check" className="text-primary text-sm underline underline-offset-4">How we check</Link>
          </div>
          {evidence.kind === 'verified' ? (
            <p className="text-[0.9rem] leading-relaxed">
              Checked against {evidence.verified.registry} on {formatDate(evidence.verified.checked)}. {whatWasChecked(evidence.verified)}{' '}
              <a href={evidence.verified.url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                {evidence.verified.checks.includes('absent') ? 'Search the registry' : 'Registry record'} ↗
              </a>
            </p>
          ) : evidence.kind === 'reviewed' ? (
            <p className="text-[0.9rem] leading-relaxed">
              <span className="text-primary font-semibold">{REVIEWED.title}.</span> {REVIEWED.tip} Reviewed {formatDate(evidence.reviewed)}.
              {entry.source && <> <SourceLink source={entry.source} /></>}
            </p>
          ) : (
            <p className="text-[0.9rem] leading-relaxed">
              {tip ? <><span className={cn('font-semibold', tip.color)}>{tip.title}.</span> {tip.tip}</> : 'Not checked against a registry.'}
              {entry.source && <> <SourceLink source={entry.source} /></>}
            </p>
          )}
        </section>

        <section aria-labelledby="elsewhere-heading" className={SECTION}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="elsewhere-heading" className={cn(SECTION_LABEL, 'mb-0')}>{drug.generic} in other countries</h2>
            <Link href={`/drug/${drug.id}`} className="text-primary text-sm underline underline-offset-4">All {COUNTRIES.length} countries</Link>
          </div>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {others.map((c) => {
              const e = entryFor(drug, c.code);
              return (
                <li key={c.code} className="border-t first:border-t-0 sm:[&:nth-child(2)]:border-t-0">
                  <Link href={`/drug/${drug.id}/${c.slug}`} className="hover:bg-muted -mx-2 flex items-center gap-3 rounded-md px-2 py-2.5">
                    <Flag code={c.code} className="h-3.5 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{c.name}</span>
                      <span className={cn('block truncate text-xs', hasName(e) ? 'text-foreground' : 'text-muted-foreground')}>{e.brand}</span>
                    </span>
                    <StatusPill status={e.status} size="sm" className="shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
