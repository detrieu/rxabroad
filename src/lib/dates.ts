// Dates in the data are plain "YYYY-MM-DD". Reading them as local midnight keeps them from shifting a day by timezone.
const local = (iso: string) => new Date(`${iso}T00:00:00`);

/** "Nov 29, 2026", or "November 29, 2026" with month 'long'. */
export const formatDate = (iso: string, month: 'short' | 'long' = 'short') =>
  local(iso).toLocaleDateString('en', { year: 'numeric', month, day: 'numeric' });

/** "Nov 2026". */
export const formatMonth = (iso: string) => local(iso).toLocaleDateString('en', { year: 'numeric', month: 'short' });
