import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/db', () => ({ sql: vi.fn() }));

import { sql } from '@/lib/db';
import { signToken } from '@/lib/email/tokens';
import { POST } from './route';

const mockSql = vi.mocked(sql) as unknown as ReturnType<typeof vi.fn>;
const errorLog = vi.spyOn(console, 'error');
const ID = '123e4567-e89b-42d3-a456-426614174000';

const post = (t?: string | null) =>
  POST(new NextRequest(`http://localhost/api/updates/leave${t ? `?t=${t}` : ''}`, { method: 'POST', body: 'List-Unsubscribe=One-Click' }));

beforeEach(() => {
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
  mockSql.mockReset();
  errorLog.mockReset().mockImplementation(() => {});
});

describe('POST /api/updates/leave', () => {
  it('deletes the row for a valid leave token', async () => {
    mockSql.mockResolvedValue([]);
    const res = await post(signToken(ID, 'leave'));
    expect(res.status).toBe(200);
    expect(mockSql).toHaveBeenCalledTimes(1);
    expect((mockSql.mock.calls[0][0] as string[]).join('?')).toContain('delete from public.update_subscribers');
    expect(mockSql.mock.calls[0].slice(1)).toEqual([ID]);
  });

  it.each([['confirm token', () => signToken(ID, 'confirm')], ['junk', () => 'junk'], ['no token', () => null]])(
    'rejects %s',
    async (_name, make) => {
      expect((await post(make())).status).toBe(400);
      expect(mockSql).not.toHaveBeenCalled();
    },
  );

  it('returns 503 on a database error', async () => {
    mockSql.mockRejectedValue(new Error('down'));
    expect((await post(signToken(ID, 'leave'))).status).toBe(503);
  });
});
