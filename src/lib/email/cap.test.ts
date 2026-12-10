import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ sql: vi.fn() }));

import { sql } from '@/lib/db';
import { EMAIL_DAILY_CAP } from '@/lib/updates';
import { reserveEmailSlot } from './cap';

const mockSql = vi.mocked(sql) as unknown as ReturnType<typeof vi.fn>;
const errorLog = vi.spyOn(console, 'error');

beforeEach(() => {
  mockSql.mockReset();
  errorLog.mockReset().mockImplementation(() => {});
});

describe('reserveEmailSlot', () => {
  it('takes a slot', async () => {
    mockSql.mockResolvedValue([{ count: 5 }]);
    expect(await reserveEmailSlot()).toBe(true);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('takes the first slot of the day', async () => {
    mockSql.mockResolvedValue([{ count: 1 }]);
    expect(await reserveEmailSlot()).toBe(true);
  });

  it('refuses once the cap is reached, and logs it', async () => {
    mockSql.mockResolvedValue([]);
    expect(await reserveEmailSlot()).toBe(false);
    expect(errorLog).toHaveBeenCalledWith('email not sent: daily cap reached');
  });

  it('runs one atomic statement with the cap as a parameter', async () => {
    mockSql.mockResolvedValue([{ count: 1 }]);
    await reserveEmailSlot();
    expect(mockSql).toHaveBeenCalledTimes(1);
    const call = mockSql.mock.calls[0];
    expect((call[0] as string[]).join('?')).toContain('on conflict (day)');
    expect(call.slice(1)).toEqual([EMAIL_DAILY_CAP]);
  });
});
