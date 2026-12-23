import type { Metadata } from 'next';
import Link from 'next/link';
import { COUNTRIES, DRUGS, type Country, type Drug } from '@/data';
import { restrictedRows } from '@/lib/restricted';
import { Flag } from '@/components/Flag';
import { CONTAINER } from '@/components/Masthead';
import { PageHero } from '@/components/PageHero';
import { PrintButton } from '@/components/Toolbar';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Medicines banned or controlled abroad, by country',
  description: `Which common medicines are banned or controlled in ${COUNTRIES.length} countries, with a link to the rule for bringing each one in.`,
  alternates: { canonical: '/banned-or-controlled' },
};

const LABEL = 'text-muted-foreground mb-1.5 block font-mono text-[0.6rem] tracking-[0.16em] uppercase';

function Countries({ label, ink, drug, countries, className }: { label: string; ink: string; drug: Drug; countries: Country[]; className?: string }) {
  return (
    <div role="cell" className={cn('min-w-0', countries.length === 0 && 'max-md:hidden', className)}>
      <span className={cn(LABEL, 'md:sr-only')}>{label}</span>
      {countries.length === 0 ? (
        <span className="text-muted-foreground text-sm">None listed</span>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {countries.map((c) => (
            <li key={c.code}>
              <Link
                href={`/drug/${drug.id}/${c.slug}`}
                className={cn('hover:bg-muted inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium', ink)}
              >
                <Flag code={c.code} className="h-3" /> {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function BannedOrControlledPage() {
  const rows = restrictedRows(DRUGS, COUNTRIES);
  const anyUnknown = rows.some((r) => r.unknown.length > 0);
  return (
    <main>
      <PageHero eyebrow={`${COUNTRIES.length} destinations`} title="Banned or controlled abroad">
        {rows.length} of the {DRUGS.length} medicines on Rx Abroad are banned or controlled in at least one of these countries.
        Pick a country to see the rule for bringing that medicine in.
      </PageHero>
      <div className={`${CONTAINER} pt-6`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">
            A country that isn&apos;t listed for a medicine can still limit how much you bring or ask for a prescription.
          </p>
          <PrintButton className="no-print" />
        </div>
        <div role="table" aria-label="Medicines banned or controlled, by country" className="bg-card overflow-hidden rounded-2xl border shadow-sm">
          <div role="row" className="text-muted-foreground hidden border-b px-5 py-3 font-mono text-[0.65rem] tracking-[0.2em] uppercase md:grid md:grid-cols-[13rem_10rem_minmax(0,1fr)] md:gap-x-5">
            <span role="columnheader">Medicine</span>
            <span role="columnheader">Banned</span>
            <span role="columnheader">Controlled</span>
          </div>
          {rows.map(({ drug, banned, controlled, unknown }) => (
            <div key={drug.id} role="row" className="grid gap-x-5 gap-y-3 border-t px-4 py-4 first:border-t-0 md:grid-cols-[13rem_10rem_minmax(0,1fr)] md:px-5 md:[&:nth-child(2)]:border-t-0">
              <div role="cell" className="min-w-0">
                <h2 className="font-heading text-[1.05rem] leading-snug font-semibold">
                  <Link href={`/drug/${drug.id}`} className="underline-offset-4 hover:underline">{drug.generic}</Link>
                </h2>
                {drug.usAlt && <p className="text-muted-foreground text-xs">{drug.usAlt}</p>}
              </div>
              <Countries label="Banned" ink="text-ink-banned border-ink-banned/30" drug={drug} countries={banned} />
              <Countries label="Controlled" ink="text-ink-controlled border-ink-controlled/30" drug={drug} countries={controlled} />
              {unknown.length > 0 && (
                <p className="text-muted-foreground text-xs md:col-start-3">
                  Status unknown: {unknown.map((c) => c.name).join(', ')}.
                </p>
              )}
            </div>
          ))}
        </div>
        {anyUnknown && (
          <p className="text-muted-foreground mt-3 text-xs">Status unknown means no official source settles it yet. Ask the country&apos;s embassy before you travel.</p>
        )}
      </div>
    </main>
  );
}
