import { clerkClient } from '@clerk/nextjs/server';
import { isCronAuthorized } from '@/lib/cron';
import { sql } from '@/lib/db';
import { reserveEmailSlot } from '@/lib/email/cap';
import { tripEmailLinks, unsubscribeHeaders } from '@/lib/email/links';
import { sendEmail } from '@/lib/email/send';
import { tripReminderEmail } from '@/lib/email/templates';
import { reportJobFailure, withJobAlert } from '@/lib/job-alert';
import { hasTripEmailsConsent } from '@/lib/trip-emails';
import { selectReminders, sentKey, type ReminderTrip } from '@/lib/trip-reminders';

/**
 * GET /api/cron/trip-reminders → the daily permit-deadline reminder job (Vercel cron, see vercel.json). Only I/O lives
 * here; which trips and countries are due is decided in src/lib/trip-reminders.ts. The owner's address is read from
 * Clerk at send time and never stored. The response and the logs hold counts only: no addresses, user ids or trip ids.
 */

type TripRow = { id: string; user_id: string; depart: string; days: number | null; destinations: string[]; meds: string[] };
const CLERK_BATCH = 100;

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

async function run(req: Request): Promise<Response> {
  if (!isCronAuthorized(req)) return new Response(null, { status: 401 });

  const today = new Date().toISOString().slice(0, 10);
  let rows: TripRow[];
  const sent = new Set<string>();
  const emails = new Map<string, string | null>();
  const consented = new Set<string>();
  try {
    rows = (await sql`select id, user_id, depart_on::text as depart, days, destinations, meds from public.trips
      where depart_on is not null and depart_on + coalesce(days, 0) > ${today}::date`) as TripRow[];
    if (!rows.length) return Response.json({ trips: 0, due: 0, sent: 0, skipped: 0 });

    const ids = rows.map((r) => r.id);
    const done = (await sql`select trip_id, kind from public.trip_reminders_sent
      where trip_id = any(${ids}::uuid[])`) as { trip_id: string; kind: string }[];
    for (const d of done) sent.add(sentKey(d.trip_id, d.kind));

    const owners = [...new Set(rows.map((r) => r.user_id))];
    const clerk = await clerkClient();
    for (let i = 0; i < owners.length; i += CLERK_BATCH) {
      const { data } = await clerk.users.getUserList({ userId: owners.slice(i, i + CLERK_BATCH), limit: CLERK_BATCH });
      for (const user of data) {
        emails.set(user.id, user.primaryEmailAddress?.emailAddress ?? null);
        if (hasTripEmailsConsent(user.privateMetadata)) consented.add(user.id);
      }
    }
  } catch (err) {
    console.error('trip reminders failed to load:', message(err));
    await reportJobFailure('trip-reminders', err);
    return new Response(null, { status: 503 });
  }

  const trips: ReminderTrip[] = rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    depart: r.depart,
    days: r.days,
    destinations: r.destinations,
    meds: r.meds,
  }));
  const due = selectReminders({ trips, today, consented, sent });

  let sentCount = 0;
  let skipped = 0;
  for (const [i, d] of due.entries()) {
    const to = emails.get(d.userId);
    const links = to ? tripEmailLinks(d.userId) : null;
    if (to && !links) console.error('email not sent: no token secret');
    if (!to || !links) {
      skipped++;
      continue;
    }
    if (!(await reserveEmailSlot())) {
      skipped += due.length - i;
      break;
    }
    const { sent: ok } = await sendEmail({ to, ...tripReminderEmail(d, links), headers: unsubscribeHeaders(links.oneClickUrl) });
    if (!ok) {
      skipped++;
      continue;
    }
    try {
      const kinds = d.countries.map((c) => c.kind);
      await sql`insert into public.trip_reminders_sent (trip_id, kind)
        select ${d.tripId}, unnest(${kinds}::text[]) on conflict do nothing`;
    } catch (err) {
      console.error('trip reminder not recorded:', message(err));
    }
    sentCount++;
  }

  return Response.json({ trips: rows.length, due: due.length, sent: sentCount, skipped });
}

export const GET = withJobAlert('trip-reminders', run);
