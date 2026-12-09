import type { Metadata } from 'next';
import { CONTAINER } from '@/components/Masthead';
import { UpdatesTokenForm } from '@/components/UpdatesTokenForm';
import { verifyToken } from '@/lib/email/tokens';
import { CONTACT_EMAIL } from '@/lib/site';
import { leaveUpdatesList } from '../actions';

const TITLE = 'Leave the list';
export const metadata: Metadata = { title: TITLE, robots: { index: false } };

const broken = (
  <p>
    This link doesn&apos;t work. Email us and we&apos;ll remove you.{' '}
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-4">
      {CONTACT_EMAIL}
    </a>
  </p>
);

export default async function LeavePage({ searchParams }: PageProps<'/updates/leave'>) {
  const { t } = await searchParams;
  const token = typeof t === 'string' ? t : '';
  return (
    <main className={`${CONTAINER} py-10`}>
      <h1 className="font-heading text-2xl font-bold tracking-tight">{TITLE}</h1>
      <div className="mt-4">
        {verifyToken(token, 'leave') ? (
          <UpdatesTokenForm
            action={leaveUpdatesList}
            token={token}
            label="Leave the list"
            done="You've left the list. We've deleted your email address."
            bad={broken}
          />
        ) : (
          broken
        )}
      </div>
    </main>
  );
}
