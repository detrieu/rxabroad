import type { NextRequest } from 'next/server';
import { sql } from '@/lib/db';
import { verifyToken } from '@/lib/email/tokens';

/**
 * POST /api/updates/leave?t=TOKEN → one-click unsubscribe (RFC 8058). Mail providers POST form data across origins,
 * so there is no content-type check: the signed token is the authorization. No GET, so link scanners get a 405.
 */
export async function POST(req: NextRequest) {
  const id = verifyToken(req.nextUrl.searchParams.get('t'), 'leave');
  if (!id) return new Response(null, { status: 400 });
  try {
    await sql`delete from public.update_subscribers where id = ${id}`;
    return new Response(null, { status: 200 });
  } catch (err) {
    console.error('updates leave failed:', err instanceof Error ? err.message : String(err));
    return new Response(null, { status: 503 });
  }
}
