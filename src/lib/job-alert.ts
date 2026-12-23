import { sendEmail } from '@/lib/email/send';

const MAX_ERROR = 500;

/** The error text without anything personal or secret: addresses, connection strings, account ids and trip ids. */
export function scrubError(err: unknown): string {
  return (err instanceof Error ? err.message : String(err))
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[url]')
    .replace(/[^\s@<>"']+@[^\s@<>"']+/g, '[email]')
    .replace(/\buser_[A-Za-z0-9]+/g, '[user]')
    .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, '[id]')
    .slice(0, MAX_ERROR);
}

/**
 * Emails the maintainer (ALERT_EMAIL) that a daily job failed. It takes no slot from the daily email count, which lives
 * in the database that may be the thing that is down: each job runs once a day, so it sends one email a day at most.
 * Never throws.
 */
export async function reportJobFailure(job: string, err: unknown): Promise<void> {
  const to = process.env.ALERT_EMAIL;
  if (!to) {
    console.warn('job failure not emailed: ALERT_EMAIL is not set');
    return;
  }
  const error = scrubError(err);
  const text = `The daily job "${job}" failed, so it sent no emails, or only some of them.

${error}

The full error is in the Vercel logs. If a table or column is missing, run npm run db:migrate on production.`;
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  try {
    await sendEmail({ to, subject: `Rx Abroad job failed: ${job}`, text, html: `<pre>${escaped}</pre>` });
  } catch {
    console.error('job failure not emailed');
  }
}

/** Wraps a job's handler: a crash it doesn't handle itself is logged, emailed and answered with a 503. */
export function withJobAlert(job: string, run: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await run(req);
    } catch (err) {
      console.error(`${job} crashed:`, scrubError(err));
      await reportJobFailure(job, err);
      return new Response(null, { status: 503 });
    }
  };
}
