import type { Metadata } from 'next';
import { CONTAINER } from '@/components/Masthead';
import { UpdatesTokenForm } from '@/components/UpdatesTokenForm';
import { verifyToken } from '@/lib/email/tokens';
import { confirmSubscription } from '../actions';

const TITLE = 'Confirm your Rx Abroad updates';
export const metadata: Metadata = { title: TITLE, robots: { index: false } };

const expired = <p>This link has expired. Join again from any search.</p>;

export default async function ConfirmPage({ searchParams }: PageProps<'/updates/confirm'>) {
  const { t } = await searchParams;
  const token = typeof t === 'string' ? t : '';
  return (
    <main className={`${CONTAINER} py-10`}>
      <h1 className="font-heading text-2xl font-bold tracking-tight">{TITLE}</h1>
      <div className="mt-4">
        {verifyToken(token, 'confirm') ? (
          <UpdatesTokenForm action={confirmSubscription} token={token} label="Confirm" done="You're on the list." bad={expired} />
        ) : (
          expired
        )}
      </div>
    </main>
  );
}
