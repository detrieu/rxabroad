import 'server-only';
import { Resend } from 'resend';

export type EmailMessage = { to: string; subject: string; text: string; html: string; headers?: Record<string, string> };

/** Sends one email through Resend. Never throws and never logs the address. */
export async function sendEmail(msg: EmailMessage): Promise<{ sent: boolean }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.warn('email not sent: not configured');
    return { sent: false };
  }
  try {
    const { error } = await new Resend(key).emails.send({
      from,
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
      headers: msg.headers,
    });
    if (error) throw new Error(error.message);
    return { sent: true };
  } catch (err) {
    const scrubbed = (err instanceof Error ? err.message : String(err)).split(msg.to).join('[email]');
    console.error('email not sent:', scrubbed);
    return { sent: false };
  }
}
