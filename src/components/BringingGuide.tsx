import type { CountryCode } from '@/data';
import { guideFor, reviewNote } from '@/data/guides';
import { SourceLink } from './DrugEntry';

/** Anchor the travel card links to: /country/<slug>#bringing */
export const BRINGING_ANCHOR = 'bringing';

// The guide content lives in src/data/guides/<cc>.ts; this component only renders it.

export const hasBringingGuide = (code: CountryCode) => !!guideFor(code);

export function BringingGuide({ code, name }: { code: CountryCode; name: string }) {
  const guide = guideFor(code);
  if (!guide) return null;
  const reviewed = reviewNote(guide);
  return (
    <section id={BRINGING_ANCHOR} aria-labelledby="bringing-heading" className="bg-card mt-6 scroll-mt-4 rounded-2xl border p-5 shadow-sm">
      <p className="text-muted-foreground mb-1 font-mono text-[0.65rem] tracking-[0.2em] uppercase">Customs</p>
      <h2 id="bringing-heading" className="font-heading text-xl font-bold">Bringing your own medicine into {name}</h2>
      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">{guide.intro}</p>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        {guide.sections.map((s) => (
          <div key={s.title} className="min-w-0">
            <h3 className="font-heading text-[1.02rem] font-semibold">{s.title}</h3>
            <p className="mt-1 text-[0.86rem] leading-relaxed">{s.body}</p>
            {s.steps && (
              <ol className="text-muted-foreground mt-2 list-decimal space-y-1 pl-5 text-[0.84rem] leading-relaxed">
                {s.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
            )}
            <a
              href={s.link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block py-1 text-[0.82rem] font-medium underline underline-offset-2"
            >
              {s.link.label}
            </a>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <SourceLink source={guide.source} />
        {reviewed && <p className="text-muted-foreground font-mono text-[0.68rem]">{reviewed}</p>}
      </div>
    </section>
  );
}
