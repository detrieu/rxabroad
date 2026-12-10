import 'server-only';
import { sql } from '@/lib/db';
import { EMAIL_DAILY_CAP } from '@/lib/updates';

/**
 * Takes one of today's email slots, for every kind of email. One statement, so parallel sends can't go over the cap.
 * A slot stays used even if the send then fails.
 */
export async function reserveEmailSlot(): Promise<boolean> {
  const rows = await sql`insert into public.email_daily (day, count) values (current_date, 1)
    on conflict (day) do update set count = public.email_daily.count + 1
      where public.email_daily.count < ${EMAIL_DAILY_CAP}
    returning count`;
  if (rows.length > 0) return true;
  console.error('email not sent: daily cap reached');
  return false;
}
