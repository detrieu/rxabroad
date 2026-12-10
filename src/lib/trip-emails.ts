import 'server-only';
import { clerkClient } from '@clerk/nextjs/server';
import { isClerkAPIResponseError } from '@clerk/nextjs/errors';

// Trip emails are optional and need their own consent, kept in Clerk private metadata next to the health-data consent.
export const TRIP_EMAILS_CONSENT_VERSION = '2026-12-09.2';

export function hasTripEmailsConsent(privateMetadata: Record<string, unknown>): boolean {
  return !!privateMetadata.tripEmailsConsent;
}

/** Withdraws the trip emails consent and nothing else. An account that is already gone counts as withdrawn. */
export async function clearTripEmailsConsent(userId: string): Promise<boolean> {
  try {
    await (await clerkClient()).users.updateUserMetadata(userId, { privateMetadata: { tripEmailsConsent: null } });
    return true;
  } catch (err) {
    if (isClerkAPIResponseError(err) && err.status === 404) return true;
    console.error('trip emails off failed:', err instanceof Error ? err.message : String(err));
    return false;
  }
}
