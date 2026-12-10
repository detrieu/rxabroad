import type { NextRequest } from 'next/server';
import { verifyToken } from '@/lib/email/tokens';
import { clearTripEmailsConsent } from '@/lib/trip-emails';

/**
 * POST /api/trip-emails/off?t=TOKEN → one-click stop for trip emails (RFC 8058). Mail providers POST form data across
 * origins, so there is no content-type check: the signed token is the authorization. No GET, so link scanners get a 405.
 */
export async function POST(req: NextRequest) {
  const id = verifyToken(req.nextUrl.searchParams.get('t'), 'trip-emails-off');
  if (!id) return new Response(null, { status: 400 });
  return new Response(null, { status: (await clearTripEmailsConsent(id)) ? 200 : 503 });
}
