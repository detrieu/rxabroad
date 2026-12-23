import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserList } = vi.hoisted(() => ({ getUserList: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ sql: vi.fn() }));
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn() }));
vi.mock('@/lib/email/cap', () => ({ reserveEmailSlot: vi.fn() }));
vi.mock('@clerk/nextjs/server', () => ({ clerkClient: async () => ({ users: { getUserList } }) }));
vi.mock('@/data/carry-rules', async (orig) => ({
  ...(await orig<typeof import('@/data/carry-rules')>()),
  carryRuleFor: () => ({ rule: { text: 'x', applyDaysBefore: 20 }, kind: 'controlled' }),
}));

import { sql } from '@/lib/db';
import { reserveEmailSlot } from '@/lib/email/cap';
import { sendEmail } from '@/lib/email/send';
import { GET } from './route';

const mockSql = vi.mocked(sql) as unknown as ReturnType<typeof vi.fn>;
const sendMock = vi.mocked(sendEmail);
const slotMock = vi.mocked(reserveEmailSlot);
const errorLog = vi.spyOn(console, 'error');
const T1 = '123e4567-e89b-42d3-a456-426614174001';
const T2 = '123e4567-e89b-42d3-a456-426614174002';
const ADDR = 'traveler@example.com';
const med = 'oxycodone';

// Departure 2027-03-15, apply 20 days before: deadline 2027-02-23; 30 days before that is 2027-01-24.
const row = (id: string, user: string) => ({ id, user_id: user, depart: '2027-03-15', days: 10, destinations: ['JP'], meds: [med] });
const user = (id: string, consent: boolean) => ({
  id,
  primaryEmailAddress: { emailAddress: ADDR },
  privateMetadata: consent ? { tripEmailsConsent: { at: 'x', version: 'y' } } : {},
});
const get = (auth?: string) =>
  GET(new Request('http://localhost/api/cron/trip-reminders', { headers: auth ? { authorization: auth } : {} }));
const ok = () => get('Bearer cron-secret');

beforeEach(() => {
  process.env.CRON_SECRET = 'cron-secret';
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-24T08:00:00Z'));
  mockSql.mockReset();
  sendMock.mockReset().mockResolvedValue({ sent: true });
  slotMock.mockReset().mockResolvedValue(true);
  getUserList.mockReset();
  errorLog.mockReset().mockImplementation(() => {});
});

afterEach(() => vi.useRealTimers());

describe('GET /api/cron/trip-reminders', () => {
  it('answers 401 without CRON_SECRET set', async () => {
    delete process.env.CRON_SECRET;
    expect((await get('Bearer undefined')).status).toBe(401);
    expect((await get()).status).toBe(401);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('answers 401 for a wrong header', async () => {
    expect((await get('Bearer nope')).status).toBe(401);
    expect((await get()).status).toBe(401);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('returns zero counts with no trips', async () => {
    mockSql.mockResolvedValueOnce([]);
    expect(await (await ok()).json()).toEqual({ trips: 0, due: 0, sent: 0, skipped: 0 });
  });

  it('sends one email and records its kinds', async () => {
    mockSql.mockResolvedValueOnce([row(T1, 'user_a')]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    getUserList.mockResolvedValue({ data: [user('user_a', true)] });
    const res = await ok();
    expect(await res.json()).toEqual({ trips: 1, due: 1, sent: 1, skipped: 0 });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const msg = sendMock.mock.calls[0][0];
    expect(msg.to).toBe(ADDR);
    expect(msg.subject).toBe('Permit deadline for your trip to Japan');
    expect(msg.headers).toHaveProperty('List-Unsubscribe');
    expect(msg.text).not.toContain(med);
    const insert = mockSql.mock.calls[2];
    expect((insert[0] as string[]).join('?')).toContain('insert into public.trip_reminders_sent');
    expect(insert.slice(1)).toEqual([T1, ['apply-30:JP:2027-02-23']]);
  });

  it('stops sending when the cap is reached', async () => {
    mockSql.mockResolvedValueOnce([row(T1, 'user_a'), row(T2, 'user_b')]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    getUserList.mockResolvedValue({ data: [user('user_a', true), user('user_b', true)] });
    slotMock.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect(await (await ok()).json()).toEqual({ trips: 2, due: 2, sent: 1, skipped: 1 });
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(mockSql).toHaveBeenCalledTimes(3);
  });

  it('does not email an owner without consent', async () => {
    mockSql.mockResolvedValueOnce([row(T1, 'user_a')]).mockResolvedValueOnce([]);
    getUserList.mockResolvedValue({ data: [user('user_a', false)] });
    expect(await (await ok()).json()).toEqual({ trips: 1, due: 0, sent: 0, skipped: 0 });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('counts a failed send as skipped and records nothing', async () => {
    mockSql.mockResolvedValueOnce([row(T1, 'user_a')]).mockResolvedValueOnce([]);
    getUserList.mockResolvedValue({ data: [user('user_a', true)] });
    sendMock.mockResolvedValue({ sent: false });
    expect(await (await ok()).json()).toEqual({ trips: 1, due: 1, sent: 0, skipped: 1 });
    expect(mockSql).toHaveBeenCalledTimes(2);
  });

  it('answers 503 when loading fails, without logging ids', async () => {
    mockSql.mockRejectedValue(new Error('db down'));
    expect((await ok()).status).toBe(503);
  });

  it('puts no address, user id or trip id in the response', async () => {
    mockSql.mockResolvedValueOnce([row(T1, 'user_a')]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    getUserList.mockResolvedValue({ data: [user('user_a', true)] });
    const body = await (await ok()).text();
    for (const secret of [ADDR, 'user_a', T1]) expect(body).not.toContain(secret);
  });

  it('emails the maintainer when loading fails, and only then', async () => {
    process.env.ALERT_EMAIL = 'maintainer@example.com';
    try {
      mockSql.mockRejectedValue(new Error('column "depart_on" does not exist'));
      expect((await ok()).status).toBe(503);
      expect(sendMock).toHaveBeenCalledTimes(1);
      expect(sendMock.mock.calls[0][0]).toMatchObject({ to: 'maintainer@example.com', subject: 'Rx Abroad job failed: trip-reminders' });
      expect(slotMock).not.toHaveBeenCalled();
      expect((await get('Bearer nope')).status).toBe(401);
      expect(sendMock).toHaveBeenCalledTimes(1);
    } finally {
      delete process.env.ALERT_EMAIL;
    }
  });
});
