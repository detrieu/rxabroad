import { sql } from '@/lib/db';
import { normaliseEmail, UPDATES_CONSENT_VERSION, UPDATES_MAX_SUBSCRIBERS } from '@/lib/updates';

/**
 * POST /api/updates { email } → adds an address to the optional updates list. Only the email and the consent
 * version are stored: no search, IP or session. `website` is a field people never see; bots that fill it are ignored.
 */

export async function POST(req: Request) {
  // Only the app's own fetch sends JSON; a cross-site HTML form can't.
  if (!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  const body = await req.json().catch(() => null);
  if (body?.website) return new Response(null, { status: 204 });
  const email = normaliseEmail(body?.email);
  if (!email) return Response.json({ error: 'invalid-email' }, { status: 400 });
  try {
    // A new address, a repeat and a full table all answer the same, so nothing reveals who is on the list.
    await sql`insert into public.update_subscribers (email, consent_version)
      select ${email}, ${UPDATES_CONSENT_VERSION}
      where (select count(*) from public.update_subscribers) < ${UPDATES_MAX_SUBSCRIBERS}
      on conflict (email) do nothing`;
    return new Response(null, { status: 204 });
  } catch (err) {
    // The message can quote the address (a constraint error, for example), so it is scrubbed before logging.
    const msg = (err instanceof Error ? err.message : String(err)).split(email).join('[email]');
    console.error('updates signup not saved:', msg);
    return new Response(null, { status: 503 });
  }
}
