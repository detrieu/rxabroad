import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserList, pairs } = vi.hoisted(() => ({
  getUserList: vi.fn(),
  pairs: { list: [{ drugId: 'oxycodone', country: 'JP', fingerprint: 'new' }] as { drugId: string; country: string; fingerprint: string }[] },
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ sql: vi.fn() }));
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn() }));
vi.mock('@/lib/email/cap', () => ({ reserveEmailSlot: vi.fn() }));
vi.mock('@clerk/nextjs/server', () => ({ clerkClient: async () => ({ users: { getUserList } }) }));
vi.mock('@/lib/rule-alerts', async (orig) => ({
  ...(await orig<typeof import('@/lib/rule-alerts')>()),
  currentFingerprints: () => pairs.list,
}));

import { sql } from '@/lib/db';
import { reserveEmailSlot } from '@/lib/email/cap';
import { sendEmail } from '@/lib/email/send';
import { FIRST_SEEN, RULE_ALERT_MAX_PAIRS, RULE_ALERT_MAX_SENDS } from '@/lib/rule-alerts';
import { GET } from './route';

const mockSql = vi.mocked(sql) as unknown as ReturnType<typeof vi.fn>;
const sendMock = vi.mocked(sendEmail);
const slotMock = vi.mocked(reserveEmailSlot);
const errorLog = vi.spyOn(console, 'error');
const T1 = '123e4567-e89b-42d3-a456-426614174001';
const T2 = '123e4567-e89b-42d3-a456-426614174002';
const ADDR = 'traveler@example.com';
const med = 'oxycodone';
const TODAY = '2027-01-24';

const stored = [{ drug_id: med, country: 'JP', fingerprint: 'old', changed_on: FIRST_SEEN }];
const row = (id: string, user: string) => ({ id, user_id: user, depart: '2027-03-15', days: 10, destinations: ['JP'], meds: [med] });
const user = (id: string, consent: boolean) => ({
  id,
  primaryEmailAddress: { emailAddress: ADDR },
  privateMetadata: consent ? { tripEmailsConsent: { at: 'x', version: 'y' } } : {},
});
const get = (auth?: string) =>
  GET(new Request('http://localhost/api/cron/rule-alerts', { headers: auth ? { authorization: auth } : {} }));
const ok = () => get('Bearer cron-secret');
const text = (call: unknown[]) => (call[0] as string[]).join('?');

const ONE_PAIR = [{ drugId: 'oxycodone', country: 'JP', fingerprint: 'new' }];

beforeEach(() => {
  pairs.list = ONE_PAIR;
  process.env.CRON_SECRET = 'cron-secret';
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T07:00:00Z`));
  mockSql.mockReset();
  sendMock.mockReset().mockResolvedValue({ sent: true });
  slotMock.mockReset().mockResolvedValue(true);
  getUserList.mockReset();
  errorLog.mockReset().mockImplementation(() => {});
});

afterEach(() => vi.useRealTimers());

describe('GET /api/cron/rule-alerts', () => {
  it('answers 401 without CRON_SECRET set', async () => {
    delete process.env.CRON_SECRET;
    expect((await get('Bearer undefined')).status).toBe(401);
    expect((await get()).status).toBe(401);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('answers 401 for a wrong or missing header', async () => {
    expect((await get('Bearer nope')).status).toBe(401);
    expect((await get()).status).toBe(401);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it('sets the baseline and sends nothing on the first run', async () => {
    mockSql.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await (await ok()).json()).toEqual({ pairs: 1, changed: 0, trips: 0, sent: 0, skipped: 0 });
    expect(mockSql).toHaveBeenCalledTimes(2);
    expect(text(mockSql.mock.calls[1])).toContain('insert into public.rule_fingerprints');
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('sends one email and records its kind on a change', async () => {
    mockSql
      .mockResolvedValueOnce(stored)
      .mockResolvedValueOnce([]) // update
      .mockResolvedValueOnce([row(T1, 'user_a')])
      .mockResolvedValueOnce([]) // sent kinds
      .mockResolvedValueOnce([]); // record
    getUserList.mockResolvedValue({ data: [user('user_a', true)] });
    expect(await (await ok()).json()).toEqual({ pairs: 1, changed: 1, trips: 1, sent: 1, skipped: 0 });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const msg = sendMock.mock.calls[0][0];
    expect(msg.to).toBe(ADDR);
    expect(msg.subject).toBe('A rule changed for your trip to Japan');
    expect(msg.headers).toHaveProperty('List-Unsubscribe');
    expect(msg.text).not.toContain(med);
    const insert = mockSql.mock.calls[4];
    expect(text(insert)).toContain('insert into public.trip_reminders_sent');
    expect(insert.slice(1)).toEqual([T1, [`rule:JP:${TODAY}`]]);
  });

  it('stops sending when the cap is reached', async () => {
    mockSql
      .mockResolvedValueOnce(stored)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row(T1, 'user_a'), row(T2, 'user_b')])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    getUserList.mockResolvedValue({ data: [user('user_a', true), user('user_b', true)] });
    slotMock.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect(await (await ok()).json()).toEqual({ pairs: 1, changed: 1, trips: 2, sent: 1, skipped: 1 });
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it('holds a wide change: writes the rows, sends nothing, logs a count only', async () => {
    const n = RULE_ALERT_MAX_PAIRS + 1;
    pairs.list = Array.from({ length: n }, (_, i) => ({ drugId: `drug-${i}`, country: 'JP', fingerprint: 'new' }));
    const old = pairs.list.map((p) => ({ drug_id: p.drugId, country: 'JP', fingerprint: 'old', changed_on: FIRST_SEEN }));
    mockSql.mockResolvedValueOnce(old).mockResolvedValueOnce([]); // stored, update
    expect(await (await ok()).json()).toEqual({ pairs: n, changed: n, trips: 0, sent: 0, skipped: 0, held: true });
    expect(mockSql).toHaveBeenCalledTimes(2);
    expect(text(mockSql.mock.calls[1])).toContain('update public.rule_fingerprints');
    expect(sendMock).not.toHaveBeenCalled();
    expect(errorLog).toHaveBeenCalledWith(`rule alerts held: ${n} pairs changed`);
  });

  it('does not hold a change at the pair limit', async () => {
    pairs.list = Array.from({ length: RULE_ALERT_MAX_PAIRS }, (_, i) => ({ drugId: `drug-${i}`, country: 'JP', fingerprint: 'new' }));
    const old = pairs.list.map((p) => ({ drug_id: p.drugId, country: 'JP', fingerprint: 'old', changed_on: FIRST_SEEN }));
    mockSql.mockResolvedValueOnce(old).mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const body = await (await ok()).json();
    expect(body.held).toBeUndefined();
    expect(body.changed).toBe(RULE_ALERT_MAX_PAIRS);
  });

  it('stops at the per-run send budget and counts the rest as skipped', async () => {
    const n = RULE_ALERT_MAX_SENDS + 5;
    const ids = Array.from({ length: n }, (_, i) => `user_${i}`);
    const trips = ids.map((u, i) => row(`123e4567-e89b-42d3-a456-${String(i).padStart(12, '0')}`, u));
    mockSql.mockResolvedValueOnce(stored).mockResolvedValueOnce([]).mockResolvedValueOnce(trips).mockResolvedValue([]);
    getUserList.mockResolvedValue({ data: ids.map((u) => user(u, true)) });
    expect(await (await ok()).json()).toEqual({ pairs: 1, changed: 1, trips: n, sent: RULE_ALERT_MAX_SENDS, skipped: 5 });
    expect(sendMock).toHaveBeenCalledTimes(RULE_ALERT_MAX_SENDS);
    expect(slotMock).toHaveBeenCalledTimes(RULE_ALERT_MAX_SENDS);
  });

  it('answers 503 when loading fails', async () => {
    mockSql.mockRejectedValue(new Error('db down'));
    expect((await ok()).status).toBe(503);
  });

  it('puts no address, user id or trip id in the response', async () => {
    mockSql
      .mockResolvedValueOnce(stored)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row(T1, 'user_a')])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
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
      expect(sendMock.mock.calls[0][0]).toMatchObject({ to: 'maintainer@example.com', subject: 'Rx Abroad job failed: rule-alerts' });
      expect(slotMock).not.toHaveBeenCalled();
      expect((await get('Bearer nope')).status).toBe(401);
      expect(sendMock).toHaveBeenCalledTimes(1);
    } finally {
      delete process.env.ALERT_EMAIL;
    }
  });
});
