import type { Metadata } from 'next';
import { CONTAINER } from '@/components/Masthead';
import { UpdatesTokenForm } from '@/components/UpdatesTokenForm';
import { verifyToken } from '@/lib/email/tokens';
import { CONTACT_EMAIL } from '@/lib/site';
import { stopTripEmails } from '../actions';

const TITLE = 'Stop trip emails';
export const metadata: Metadata = { title: TITLE, robots: { index: false } };

const broken = (
  <p>
    This link doesn&apos;t work. Turn trip emails off on My Meds, or email us.{' '}
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-4">
      {CONTACT_EMAIL}
    </a>
  </p>
);

export default async function StopTripEmailsPage({ searchParams }: PageProps<'/trip-emails/off'>) {
  const { t } = await searchParams;
  const token = typeof t === 'string' ? t : '';
  return (
    <main className={`${CONTAINER} py-10`}>
      <h1 className="font-heading text-2xl font-bold tracking-tight">{TITLE}</h1>
      <div className="mt-4">
        {verifyToken(token, 'trip-emails-off') ? (
          <UpdatesTokenForm
            action={stopTripEmails}
            token={token}
            label="Stop trip emails"
            done="Trip emails are off. Your saved trips are kept."
            bad={broken}
          />
        ) : (
          broken
        )}
      </div>
    </main>
  );
}
