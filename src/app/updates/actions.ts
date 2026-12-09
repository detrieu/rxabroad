'use server';

import { sql } from '@/lib/db';
import { verifyToken } from '@/lib/email/tokens';
import type { TokenFormState } from '@/lib/updates';

// An action is a public POST endpoint, so each one checks its signed token itself.

export async function confirmSubscription(_prev: TokenFormState, formData: FormData): Promise<TokenFormState> {
  const id = verifyToken(formData.get('t'), 'confirm');
  if (!id) return 'bad';
  const rows = await sql`update public.update_subscribers set confirmed_at = coalesce(confirmed_at, current_date::timestamptz)
    where id = ${id} returning id`;
  return rows.length ? 'done' : 'bad';
}

export async function leaveUpdatesList(_prev: TokenFormState, formData: FormData): Promise<TokenFormState> {
  const id = verifyToken(formData.get('t'), 'leave');
  if (!id) return 'bad';
  await sql`delete from public.update_subscribers where id = ${id}`;
  return 'done';
}
