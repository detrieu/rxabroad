'use server';

import { verifyToken } from '@/lib/email/tokens';
import { clearTripEmailsConsent } from '@/lib/trip-emails';
import type { TokenFormState } from '@/lib/updates';

// An action is a public POST endpoint, so it checks its signed token itself.

export async function stopTripEmails(_prev: TokenFormState, formData: FormData): Promise<TokenFormState> {
  const id = verifyToken(formData.get('t'), 'trip-emails-off');
  if (!id) return 'bad';
  return (await clearTripEmailsConsent(id)) ? 'done' : 'bad';
}
