import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn() }));

import { sendEmail } from '@/lib/email/send';
import { reportJobFailure, scrubError, withJobAlert } from './job-alert';

const send = vi.mocked(sendEmail);
const warn = vi.spyOn(console, 'warn');
const error = vi.spyOn(console, 'error');
const req = () => new Request('http://localhost/api/cron/x');

beforeEach(() => {
  process.env.ALERT_EMAIL = 'maintainer@example.com';
  send.mockReset().mockResolvedValue({ sent: true });
  warn.mockReset().mockImplementation(() => {});
  error.mockReset().mockImplementation(() => {});
});
afterEach(() => {
  delete process.env.ALERT_EMAIL;
});

describe('scrubError', () => {
  it('removes addresses, connection strings, account ids and trip ids', () => {
    const out = scrubError(new Error(
      'a@b.co user_2abcDEF 123e4567-e89b-42d3-a456-426614174001 postgresql://me:secret@ep-x.neon.tech/db failed',
    ));
    expect(out).toBe('[email] [user] [id] [url] failed');
  });
  it('keeps the part that says what broke', () => {
    expect(scrubError(new Error('column "depart_on" does not exist'))).toBe('column "depart_on" does not exist');
  });
  it('limits the length and accepts a value that is not an Error', () => {
    expect(scrubError('x '.repeat(900))).toHaveLength(500);
  });
});

describe('reportJobFailure', () => {
  it('emails the job name and the scrubbed error', async () => {
    await reportJobFailure('rule-alerts', new Error('bad row for a@b.co <b>'));
    const msg = send.mock.calls[0][0];
    expect(msg.to).toBe('maintainer@example.com');
    expect(msg.subject).toBe('Rx Abroad job failed: rule-alerts');
    expect(msg.text).toContain('bad row for [email] <b>');
    expect(msg.html).toContain('&lt;b&gt;');
    expect(msg.text + msg.html).not.toContain('a@b.co');
  });
  it('sends nothing without ALERT_EMAIL', async () => {
    delete process.env.ALERT_EMAIL;
    await reportJobFailure('rule-alerts', new Error('x'));
    expect(send).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });
  it('never throws when the send does', async () => {
    send.mockRejectedValue(new Error('down'));
    await expect(reportJobFailure('rule-alerts', new Error('x'))).resolves.toBeUndefined();
  });
});

describe('withJobAlert', () => {
  it('passes a normal answer through', async () => {
    const res = await withJobAlert('j', async () => new Response('ok'))(req());
    expect(await res.text()).toBe('ok');
    expect(send).not.toHaveBeenCalled();
  });
  it('answers 503 and emails when the job crashes, without logging an address', async () => {
    const res = await withJobAlert('j', async () => { throw new Error('boom a@b.co'); })(req());
    expect(res.status).toBe(503);
    expect(send).toHaveBeenCalledTimes(1);
    expect(error.mock.calls.flat().join(' ')).not.toContain('a@b.co');
  });
});
