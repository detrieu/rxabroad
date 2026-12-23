import { clerkClient } from '@clerk/nextjs/server';
import { isCronAuthorized } from '@/lib/cron';
import { sql } from '@/lib/db';
import { reserveEmailSlot } from '@/lib/email/cap';
import { tripEmailLinks, unsubscribeHeaders } from '@/lib/email/links';
import { sendEmail } from '@/lib/email/send';
import { ruleChangeEmail } from '@/lib/email/templates';
import {
  currentFingerprints,
  diffFingerprints,
  RULE_ALERT_MAX_PAIRS,
  RULE_ALERT_MAX_SENDS,
  selectRuleAlerts, type StoredRow,
} from '@/lib/rule-alerts';
import { reportJobFailure, withJobAlert } from '@/lib/job-alert';
import { hasTripEmailsConsent } from '@/lib/trip-emails';
import { sentKey, type ReminderTrip } from '@/lib/trip-reminders';

/**
 * GET /api/cron/rule-alerts → the daily rule-change alert job (Vercel cron, see vercel.json). Only I/O lives here:
 * what changed and which trips are told is decided in src/lib/rule-alerts.ts. The owner's address is read from Clerk
 * at send time and never stored. The response and the logs hold counts only: no addresses, user ids or trip ids.
 */

type TripRow = { id: string; user_id: string; depart: string; days: number | null; destinations: string[]; meds: string[] };
const CLERK_BATCH = 100;

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

async function run(req: Request): Promise<Response> {
  if (!isCronAuthorized(req)) return new Response(null, { status: 401 });

  const today = new Date().toISOString().slice(0, 10);
  const current = currentFingerprints();
  let rows: TripRow[];
  const sent = new Set<string>();
  const emails = new Map<string, string | null>();
  const consented = new Set<string>();
  let diff: ReturnType<typeof diffFingerprints>;
  try {
    const stored = (
      (await sql`select drug_id, country, fingerprint, changed_on::text as changed_on from public.rule_fingerprints`) as {
        drug_id: string;
        country: string;
        fingerprint: string;
        changed_on: string;
      }[]
    ).map((r): StoredRow => ({ drugId: r.drug_id, country: r.country, fingerprint: r.fingerprint, changedOn: r.changed_on }));
    diff = diffFingerprints(stored, current, today);

    if (diff.inserts.length) {
      const ids = diff.inserts.map((r) => r.drugId);
      const codes = diff.inserts.map((r) => r.country);
      const fps = diff.inserts.map((r) => r.fingerprint);
      const dates = diff.inserts.map((r) => r.changedOn);
      await sql`insert into public.rule_fingerprints (drug_id, country, fingerprint, changed_on)
        select * from unnest(${ids}::text[], ${codes}::text[], ${fps}::text[], ${dates}::date[]) on conflict do nothing`;
    }
    if (diff.updates.length) {
      const ids = diff.updates.map((r) => r.drugId);
      const codes = diff.updates.map((r) => r.country);
      const fps = diff.updates.map((r) => r.fingerprint);
      await sql`update public.rule_fingerprints r set fingerprint = v.fp, changed_on = ${today}::date
        from unnest(${ids}::text[], ${codes}::text[], ${fps}::text[]) as v(drug_id, country, fp)
        where r.drug_id = v.drug_id and r.country = v.country`;
    }
    if (!diff.changed.length) return Response.json({ pairs: current.length, changed: 0, trips: 0, sent: 0, skipped: 0 });
    if (diff.changed.length > RULE_ALERT_MAX_PAIRS) {
      console.error(`rule alerts held: ${diff.changed.length} pairs changed`);
      return Response.json({ pairs: current.length, changed: diff.changed.length, trips: 0, sent: 0, skipped: 0, held: true });
    }

    const codes = [...new Set(diff.changed.map((c) => c.code))];
    const drugIds = [...new Set(diff.changed.map((c) => c.drugId))];
    rows = (await sql`select id, user_id, depart_on::text as depart, days, destinations, meds from public.trips
      where depart_on is not null and depart_on + coalesce(days, 0) > ${today}::date
      and destinations && ${codes}::text[] and meds && ${drugIds}::text[]`) as TripRow[];
    if (!rows.length) return Response.json({ pairs: current.length, changed: diff.changed.length, trips: 0, sent: 0, skipped: 0 });

    const ids = rows.map((r) => r.id);
    const done = (await sql`select trip_id, kind from public.trip_reminders_sent
      where trip_id = any(${ids}::uuid[]) and kind like 'rule:%'`) as { trip_id: string; kind: string }[];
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
    console.error('rule alerts failed to load:', message(err));
    await reportJobFailure('rule-alerts', err);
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
  const alerts = selectRuleAlerts({ trips, changed: diff.changed, today, consented, sent });

  let sentCount = 0;
  let skipped = 0;
  let reserved = 0;
  for (const [i, a] of alerts.entries()) {
    const to = emails.get(a.userId);
    const links = to ? tripEmailLinks(a.userId) : null;
    if (to && !links) console.error('email not sent: no token secret');
    if (!to || !links) {
      skipped++;
      continue;
    }
    if (reserved >= RULE_ALERT_MAX_SENDS) {
      skipped += alerts.length - i;
      break;
    }
    if (!(await reserveEmailSlot())) {
      skipped += alerts.length - i;
      break;
    }
    reserved++;
    const { sent: ok } = await sendEmail({ to, ...ruleChangeEmail(a, links), headers: unsubscribeHeaders(links.oneClickUrl) });
    if (!ok) {
      skipped++;
      continue;
    }
    try {
      const kinds = a.countries.map((c) => c.kind);
      await sql`insert into public.trip_reminders_sent (trip_id, kind)
        select ${a.tripId}, unnest(${kinds}::text[]) on conflict do nothing`;
    } catch (err) {
      console.error('rule alert not recorded:', message(err));
    }
    sentCount++;
  }

  return Response.json({ pairs: current.length, changed: diff.changed.length, trips: alerts.length, sent: sentCount, skipped });
}

export const GET = withJobAlert('rule-alerts', run);
