import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/db', () => ({ sql: vi.fn() }));

import { sql } from '@/lib/db';
import { signToken, CONFIRM_TOKEN_TTL_MS } from '@/lib/email/tokens';
import { confirmSubscription, leaveUpdatesList } from './actions';

const mockSql = vi.mocked(sql) as unknown as ReturnType<typeof vi.fn>;
const ID = '123e4567-e89b-42d3-a456-426614174000';
const form = (t?: string | null) => {
  const f = new FormData();
  if (t != null) f.set('t', t);
  return f;
};

beforeEach(() => {
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
  mockSql.mockReset();
});

describe('confirmSubscription', () => {
  it('confirms with a good token', async () => {
    mockSql.mockResolvedValue([{ id: ID }]);
    expect(await confirmSubscription('idle', form(signToken(ID, 'confirm')))).toBe('done');
    expect(mockSql.mock.calls[0].slice(1)).toEqual([ID]);
    expect((mockSql.mock.calls[0][0] as string[]).join('?')).toContain('coalesce(confirmed_at, current_date::timestamptz)');
  });

  it('is bad when the row is gone', async () => {
    mockSql.mockResolvedValue([]);
    expect(await confirmSubscription('idle', form(signToken(ID, 'confirm')))).toBe('bad');
  });

  it.each([
    ['junk', () => 'junk'],
    ['expired', () => signToken(ID, 'confirm', Date.now() - CONFIRM_TOKEN_TTL_MS - 1000)],
    ['wrong purpose', () => signToken(ID, 'leave')],
    ['missing', () => null],
  ])('is bad for a %s token without touching the database', async (_n, make) => {
    expect(await confirmSubscription('idle', form(make()))).toBe('bad');
    expect(mockSql).not.toHaveBeenCalled();
  });
});

describe('leaveUpdatesList', () => {
  it('deletes with a good token', async () => {
    mockSql.mockResolvedValue([]);
    expect(await leaveUpdatesList('idle', form(signToken(ID, 'leave')))).toBe('done');
    expect((mockSql.mock.calls[0][0] as string[]).join('?')).toContain('delete from public.update_subscribers');
    expect(mockSql.mock.calls[0].slice(1)).toEqual([ID]);
  });

  it.each([
    ['junk', () => 'junk'],
    ['wrong purpose', () => signToken(ID, 'confirm')],
    ['missing', () => null],
  ])('is bad for a %s token without touching the database', async (_n, make) => {
    expect(await leaveUpdatesList('idle', form(make()))).toBe('bad');
    expect(mockSql).not.toHaveBeenCalled();
  });
});
