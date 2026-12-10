import { SITE_URL } from '@/lib/site';
import { signToken } from './tokens';

export type SubscriberLinks = { confirmUrl: string; leaveUrl: string; oneClickUrl: string };

/** Confirm, leave and one-click leave URLs for a subscriber. Null if the tokens can't be signed. */
export function subscriberLinks(id: string, now = Date.now()): SubscriberLinks | null {
  const confirm = signToken(id, 'confirm', now);
  const leave = signToken(id, 'leave', now);
  if (!confirm || !leave) return null;
  return {
    confirmUrl: `${SITE_URL}/updates/confirm?t=${confirm}`,
    leaveUrl: `${SITE_URL}/updates/leave?t=${leave}`,
    oneClickUrl: `${SITE_URL}/api/updates/leave?t=${leave}`,
  };
}

export type TripEmailLinks = { myMedsUrl: string; stopUrl: string; oneClickUrl: string };

/** My Meds, stop and one-click stop URLs for trip emails. Null if the token can't be signed. */
export function tripEmailLinks(userId: string, now = Date.now()): TripEmailLinks | null {
  const off = signToken(userId, 'trip-emails-off', now);
  if (!off) return null;
  return {
    myMedsUrl: `${SITE_URL}/my-meds`,
    stopUrl: `${SITE_URL}/trip-emails/off?t=${off}`,
    oneClickUrl: `${SITE_URL}/api/trip-emails/off?t=${off}`,
  };
}

/** RFC 8058 headers for one-click unsubscribe. */
export function unsubscribeHeaders(oneClickUrl: string): Record<string, string> {
  return { 'List-Unsubscribe': `<${oneClickUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
}
