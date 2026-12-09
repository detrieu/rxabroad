/** The form a search is compared in: trimmed, whitespace collapsed, lower case. */
export const normaliseQuery = (q: string) => q.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Whether to show the "not covered yet" line. Hidden while the US name hint shows a covered match for the
 * same query, because then Rx Abroad does cover it under its generic name.
 */
export function showNotCovered(query: string, coveredFor: string | null): boolean {
  return coveredFor === null || coveredFor !== normaliseQuery(query);
}
