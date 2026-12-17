import type { CarryVerdict } from '@/lib/carry-verdict';
import { cn } from '@/lib/utils';
import { cautionInk } from './CautionBox';

export function VerdictBadge({ verdict, className }: { verdict: CarryVerdict; className?: string }) {
  return (
    <p className={cn('inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold', cautionInk(verdict.tone), className)}>
      {verdict.label}
    </p>
  );
}
