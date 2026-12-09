import { after } from 'next/server';
import { sql } from '@/lib/db';
import { sendEmail } from '@/lib/email/send';
import { subscriberLinks, unsubscribeHeaders } from '@/lib/email/links';
import { confirmEmail } from '@/lib/email/templates';
import {
  EMAIL_DAILY_CAP,
  normaliseEmail,
  UNCONFIRMED_RETENTION_DAYS,
  UPDATES_CONSENT_VERSION,
  UPDATES_MAX_SUBSCRIBERS,
} from '@/lib/updates';

/**
 * POST /api/updates { email } → adds an address to the optional updates list and emails a confirmation link.
 * Only the email, the consent version and the day the last confirmation went out are stored: no search, IP or
 * session. `website` is a field people never see; bots that fill it are ignored. Every outcome answers 204 (new,
 * repeat, confirmed, full table, daily cap, email not sent), so nothing reveals who is on the list. Unconfirmed
 * addresses are deleted after UNCONFIRMED_RETENTION_DAYS.
 */

// The message can quote the address (a constraint error, for example), so it is scrubbed before logging.
const scrub = (err: unknown, email: string) => (err instanceof Error ? err.message : String(err)).split(email).join('[email]');

async function sendConfirmation(id: string, email: string) {
  try {
    const [{ n }] = (await sql`select count(*)::int as n from public.update_subscribers
      where confirm_sent_on = current_date`) as { n: number }[];
    if (n >= EMAIL_DAILY_CAP) return;

    const links = subscriberLinks(id);
    if (!links) {
      console.error('email not sent: no token secret');
      return;
    }
    const { sent } = await sendEmail({ to: email, ...confirmEmail(links), headers: unsubscribeHeaders(links.oneClickUrl) });
    if (sent) await sql`update public.update_subscribers set confirm_sent_on = current_date where id = ${id}`;
  } catch (err) {
    console.error('updates confirmation not sent:', scrub(err, email));
  }
}

export async function POST(req: Request) {
  // Only the app's own fetch sends JSON; a cross-site HTML form can't.
  if (!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  const body = await req.json().catch(() => null);
  if (body?.website) return new Response(null, { status: 204 });
  const email = normaliseEmail(body?.email);
  if (!email) return Response.json({ error: 'invalid-email' }, { status: 400 });
  try {
    await sql`delete from public.update_subscribers
      where confirmed_at is null and consented_at < current_date - ${UNCONFIRMED_RETENTION_DAYS}::int`;

    // A row comes back only when a confirmation is due: a new address, or an unconfirmed one not emailed today.
    const due = (await sql`with ins as (
        insert into public.update_subscribers (email, consent_version)
        select ${email}, ${UPDATES_CONSENT_VERSION}
        where (select count(*) from public.update_subscribers) < ${UPDATES_MAX_SUBSCRIBERS}
        on conflict (email) do nothing
        returning id)
      select id, true as is_new from ins
      union all
      select id, false as is_new from public.update_subscribers
      where email = ${email} and confirmed_at is null
        and (confirm_sent_on is null or confirm_sent_on < current_date)
        and not exists (select 1 from ins)`) as { id: string; is_new: boolean }[];
    if (!due.length) return new Response(null, { status: 204 });
    const { id } = due[0];
    // Everything past this point runs after the reply, so response time doesn't show whether an email went out.
    after(() => sendConfirmation(id, email));
    return new Response(null, { status: 204 });
  } catch (err) {
    console.error('updates signup not saved:', scrub(err, email));
    return new Response(null, { status: 503 });
  }
}
