export type TripDates = { depart: string | null; days: number | null };
const NO_DATES: TripDates = { depart: null, days: null };

function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Stored as "{depart}|{days}", either part may be empty. Each part is checked alone; a bad part reads as unset. */
export function parseTripDates(raw: string | null): TripDates {
  if (raw === null) return NO_DATES;
  const parts = raw.split('|');
  if (parts.length !== 2) return NO_DATES;
  const [d, n] = parts;
  const days = /^\d+$/.test(n) && Number(n) >= 1 && Number(n) <= 365 ? Number(n) : null;
  return { depart: validDate(d) ? d : null, days };
}

export function serializeTripDates(t: TripDates): string | null {
  if (t.depart === null && t.days === null) return null;
  return `${t.depart ?? ''}|${t.days ?? ''}`;
}
