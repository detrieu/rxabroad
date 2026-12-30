import type { CountryEntry } from '@/data';
import { evidenceFor } from '@/lib/evidence';
import { ConfBadge, ReviewedBadge, VerifiedBadge } from './ConfBadge';

/**
 * The marker after an entry's "Ask for" name: the registry check mark, else the pharmacist review, else the confidence hint.
 * Not a client component: only the evidence is sent to the browser, not the whole entry.
 */
export function EntryBadges({ entry }: { entry: CountryEntry }) {
  const evidence = evidenceFor(entry);
  if (evidence.kind === 'verified') return <VerifiedBadge verified={evidence.verified} />;
  if (evidence.kind === 'reviewed') return <ReviewedBadge reviewed={evidence.reviewed} />;
  return <ConfBadge confidence={evidence.confidence} />;
}
