import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ sql: vi.fn() }));
const afterCallbacks: Array<() => unknown> = [];
vi.mock('next/server', () => ({ after: (cb: () => unknown) => void afterCallbacks.push(cb) }));
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn() }));
vi.mock('@/lib/email/cap', () => ({ reserveEmailSlot: vi.fn() }));

import { sql } from '@/lib/db';
import { reserveEmailSlot } from '@/lib/email/cap';
import { sendEmail } from '@/lib/email/send';
import { UNCONFIRMED_RETENTION_DAYS, UPDATES_CONSENT_VERSION, UPDATES_MAX_SUBSCRIBERS } from '@/lib/updates';
import { POST } from './route';

const mockSql = vi.mocked(sql) as unknown as ReturnType<typeof vi.fn>;
const sendMock = vi.mocked(sendEmail);
const slotMock = vi.mocked(reserveEmailSlot);
const ID = '123e4567-e89b-42d3-a456-426614174000';
const errorLog = vi.spyOn(console, 'error');

const runAfter = async () => {
  for (const cb of afterCallbacks.splice(0)) await cb();
};

// Posts, then runs whatever the route scheduled with after(), as the platform does once the reply is sent.
const post = async (body: unknown, contentType = 'application/json') => {
  const res = await POST(
    new Request('http://localhost/api/updates', {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
  await runAfter();
  return res;
};

beforeEach(() => {
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
  afterCallbacks.length = 0;
  mockSql.mockReset();
  sendMock.mockReset();
  slotMock.mockReset().mockResolvedValue(true);
  errorLog.mockReset();
  errorLog.mockImplementation(() => {});
});

describe('POST /api/updates', () => {
  it('rejects a non-JSON content type', async () => {
    const res = await post('email=a@b.co', 'text/plain');
    expect(res.status).toBe(415);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('ignores a filled honeypot without touching the database', async () => {
    const res = await post({ email: 'a@b.co', website: 'x' });
    expect(res.status).toBe(204);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('treats malformed JSON as an invalid email', async () => {
    const res = await post('{not json');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid-email' });
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('rejects an invalid email', async () => {
    const res = await post({ email: 'nope' });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid-email' });
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('cleans up old unconfirmed rows first, with the retention days', async () => {
    mockSql.mockResolvedValue([]);
    await post({ email: 'a@b.co' });
    const call = mockSql.mock.calls[0];
    expect((call[0] as string[]).join('?')).toContain('delete from public.update_subscribers');
    expect(call.slice(1)).toEqual([UNCONFIRMED_RETENTION_DAYS]);
  });

  it('stores a normalised email with the consent version and cap, and sends once for a new row', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: ID, is_new: true }]).mockResolvedValueOnce([]);
    sendMock.mockResolvedValue({ sent: true });
    const res = await post({ email: '  A@B.CO ' });
    expect(res.status).toBe(204);
    expect(mockSql).toHaveBeenCalledTimes(3);
    const upsert = mockSql.mock.calls[1];
    expect(upsert.slice(1)).toEqual(['a@b.co', UPDATES_CONSENT_VERSION, UPDATES_MAX_SUBSCRIBERS, 'a@b.co']);
    expect(sendMock).toHaveBeenCalledTimes(1);
    const arg = sendMock.mock.calls[0][0];
    expect(arg.to).toBe('a@b.co');
    expect(arg.subject).toBe('Confirm your Rx Abroad updates');
    expect(arg.headers).toHaveProperty('List-Unsubscribe');
    const last = mockSql.mock.calls[2];
    expect((last[0] as string[]).join('?')).toContain('confirm_sent_on = current_date');
    expect(last.slice(1)).toEqual([ID]);
  });

  it('sends nothing for a repeat the same day or a confirmed address', async () => {
    mockSql.mockResolvedValue([]);
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
    expect(mockSql).toHaveBeenCalledTimes(2);
    expect(sendMock).not.toHaveBeenCalled();
    const text = (mockSql.mock.calls[1][0] as string[]).join('?');
    expect(text).toContain('confirmed_at is null');
    expect(text).toContain('confirm_sent_on < current_date');
  });

  it('sends again the next day while unconfirmed', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: ID, is_new: false }]).mockResolvedValueOnce([]);
    sendMock.mockResolvedValue({ sent: true });
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it('sends nothing once the daily cap is reached', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: ID, is_new: true }]);
    slotMock.mockResolvedValue(false);
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
    expect(slotMock).toHaveBeenCalledTimes(1);
    expect(sendMock).not.toHaveBeenCalled();
    expect(mockSql).toHaveBeenCalledTimes(2);
  });

  it('does not record a send that failed', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: ID, is_new: true }]);
    sendMock.mockResolvedValue({ sent: false });
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
    expect(mockSql).toHaveBeenCalledTimes(2);
  });

  it('sends nothing without a token secret', async () => {
    delete process.env.UPDATES_TOKEN_SECRET;
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: ID, is_new: true }]);
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
    expect(sendMock).not.toHaveBeenCalled();
    expect(mockSql).toHaveBeenCalledTimes(2);
    expect(slotMock).not.toHaveBeenCalled();
  });

  it('replies before the cap check, send or update run', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: ID, is_new: true }]).mockResolvedValueOnce([]);
    sendMock.mockResolvedValue({ sent: true });
    const res = await POST(
      new Request('http://localhost/api/updates', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co' }) }),
    );
    expect(res.status).toBe(204);
    expect(mockSql).toHaveBeenCalledTimes(2);
    expect(sendMock).not.toHaveBeenCalled();
    await runAfter();
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it('scrubs the address when the after() work fails', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: ID, is_new: true }]);
    slotMock.mockRejectedValue(new Error('bad (email)=(a@b.co)'));
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
    expect(errorLog).toHaveBeenCalled();
    for (const call of errorLog.mock.calls) for (const arg of call) expect(String(arg)).not.toContain('a@b.co');
  });

  it('answers the same for a repeat signup', async () => {
    mockSql.mockResolvedValue([]);
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
    expect((await post({ email: 'a@b.co' })).status).toBe(204);
  });

  it('returns 503 when the table is missing', async () => {
    mockSql.mockRejectedValue(new Error('relation "public.update_subscribers" does not exist'));
    const res = await post({ email: 'a@b.co' });
    expect(res.status).toBe(503);
  });

  it('never logs the address', async () => {
    mockSql.mockRejectedValue(new Error('duplicate key (email)=(a@b.co) violates constraint'));
    const res = await post({ email: 'a@b.co' });
    expect(res.status).toBe(503);
    expect(errorLog).toHaveBeenCalled();
    for (const call of errorLog.mock.calls) {
      for (const arg of call) expect(String(arg)).not.toContain('a@b.co');
    }
  });
});
