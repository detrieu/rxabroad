// Stored with each signup, like CONSENT_VERSION in src/app/my-meds/actions.ts. Bump it when the signup wording changes.
export const UPDATES_CONSENT_VERSION = '2026-12-09';

// Each new address is a row, so this caps table growth from scripts, like MAX_SEARCH_MISSES.
export const UPDATES_MAX_SUBSCRIBERS = 50_000;

// db/migrations/006_updates_list.sql checks the same length.
export const EMAIL_MAX_LENGTH = 254;

/** Trimmed, lower-cased address, or null if it doesn't look like one. */
export function normaliseEmail(input: unknown): string | null {
  const email = String(input ?? '').trim().toLowerCase();
  if (email.length < 3 || email.length > EMAIL_MAX_LENGTH) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

// Caps every email we send in a day, kept under the Resend plan's daily sending limit (Dez confirms that limit).
export const EMAIL_DAILY_CAP = 90;
// Unconfirmed addresses are deleted after this many days (the confirmation email says 30).
export const UNCONFIRMED_RETENTION_DAYS = 30;
export type TokenFormState = 'idle' | 'done' | 'bad';
