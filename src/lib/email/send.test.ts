import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('resend', () => ({ Resend: class { emails = { send: sendMock }; } }));

import { sendEmail } from './send';

const msg = { to: 'a@b.co', subject: 'S', text: 'T', html: '<p>T</p>', headers: { 'X-A': 'b' } };
const warn = vi.spyOn(console, 'warn');
const error = vi.spyOn(console, 'error');

beforeEach(() => {
  sendMock.mockReset();
  warn.mockReset().mockImplementation(() => {});
  error.mockReset().mockImplementation(() => {});
  process.env.RESEND_API_KEY = 'key';
  process.env.EMAIL_FROM = 'Rx Abroad <u@example.com>';
});
afterEach(() => {
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
});

describe('sendEmail', () => {
  it.each(['RESEND_API_KEY', 'EMAIL_FROM'])('does not send when %s is missing', async (name) => {
    delete process.env[name];
    expect(await sendEmail(msg)).toEqual({ sent: false });
    expect(warn).toHaveBeenCalledWith('email not sent: not configured');
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('sends with the configured sender', async () => {
    sendMock.mockResolvedValue({ data: { id: '1' }, error: null });
    expect(await sendEmail(msg)).toEqual({ sent: true });
    expect(sendMock).toHaveBeenCalledWith({
      from: 'Rx Abroad <u@example.com>',
      to: 'a@b.co',
      subject: 'S',
      text: 'T',
      html: '<p>T</p>',
      headers: { 'X-A': 'b' },
    });
  });

  it('fails on a returned error without logging the address', async () => {
    sendMock.mockResolvedValue({ data: null, error: { message: 'bad to a@b.co' } });
    expect(await sendEmail(msg)).toEqual({ sent: false });
    expect(error).toHaveBeenCalled();
    for (const call of error.mock.calls) for (const arg of call) expect(String(arg)).not.toContain('a@b.co');
  });

  it('fails on a throw without logging the address', async () => {
    sendMock.mockRejectedValue(new Error('bad to a@b.co'));
    expect(await sendEmail(msg)).toEqual({ sent: false });
    expect(error).toHaveBeenCalled();
    for (const call of error.mock.calls) for (const arg of call) expect(String(arg)).not.toContain('a@b.co');
  });
});
