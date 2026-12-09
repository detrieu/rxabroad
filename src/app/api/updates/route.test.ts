import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ sql: vi.fn() }));

import { sql } from '@/lib/db';
import { UPDATES_CONSENT_VERSION, UPDATES_MAX_SUBSCRIBERS } from '@/lib/updates';
import { POST } from './route';

const mockSql = vi.mocked(sql) as unknown as ReturnType<typeof vi.fn>;
const errorLog = vi.spyOn(console, 'error');

const post = (body: unknown, contentType = 'application/json') =>
  POST(
    new Request('http://localhost/api/updates', {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  mockSql.mockReset();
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

  it('stores a normalised email with the consent version and cap', async () => {
    mockSql.mockResolvedValue([]);
    const res = await post({ email: '  A@B.CO ' });
    expect(res.status).toBe(204);
    expect(mockSql).toHaveBeenCalledTimes(1);
    const call = mockSql.mock.calls[0];
    expect(call.slice(1)).toEqual(['a@b.co', UPDATES_CONSENT_VERSION, UPDATES_MAX_SUBSCRIBERS]);
    const text = (call[0] as string[]).join('?');
    expect(text).toContain('insert into public.update_subscribers (email, consent_version)');
    expect(text).toContain('on conflict (email) do nothing');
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
