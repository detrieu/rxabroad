import { isCountryCode, isDrugId } from '@/data';
import { sql } from '@/lib/db';
import { REPORT_MAX_LENGTH, REPORT_MIN_LENGTH } from '@/lib/feedback';

/**
 * POST /api/feedback { drugId, country, message } → stores a problem someone reports with one entry.
 * Anonymous: no user, IP or session is kept. `website` is a field people never see; bots that fill it are ignored.
 */

export async function POST(req: Request) {
  // Only the app's own fetch sends JSON; a cross-site HTML form can't.
  if (!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  const body = await req.json().catch(() => null);
  const drugId = String(body?.drugId ?? '');
  const country = String(body?.country ?? '');
  const message = String(body?.message ?? '').trim().replace(/\s+\n/g, '\n');
  if (body?.website) return new Response(null, { status: 204 });
  if (!isDrugId(drugId) || !isCountryCode(country) || message.length < REPORT_MIN_LENGTH || message.length > REPORT_MAX_LENGTH) {
    return Response.json({ error: `Write a few words about what is wrong (up to ${REPORT_MAX_LENGTH} characters).` }, { status: 400 });
  }
  try {
    await sql`insert into public.feedback (drug_id, country, message) values (${drugId}, ${country}, ${message})`;
    return new Response(null, { status: 204 });
  } catch (err) {
    console.error('feedback not saved:', err instanceof Error ? err.message : err);
    return Response.json({ error: 'Could not send it. Try again later.' }, { status: 502 });
  }
}
