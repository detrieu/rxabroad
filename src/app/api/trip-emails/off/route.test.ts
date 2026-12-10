import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/trip-emails', () => ({ clearTripEmailsConsent: vi.fn() }));

import { signToken } from '@/lib/email/tokens';
import { clearTripEmailsConsent } from '@/lib/trip-emails';
import { POST } from './route';

const clearMock = vi.mocked(clearTripEmailsConsent);
const USER = 'user_2abcXYZ';
const post = (t?: string | null) =>
  POST(new NextRequest(`http://localhost/api/trip-emails/off${t ? `?t=${t}` : ''}`, { method: 'POST', body: 'List-Unsubscribe=One-Click' }));

beforeEach(() => {
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
  clearMock.mockReset().mockResolvedValue(true);
});

describe('POST /api/trip-emails/off', () => {
  it('answers 200 for a good token', async () => {
    expect((await post(signToken(USER, 'trip-emails-off'))).status).toBe(200);
    expect(clearMock).toHaveBeenCalledWith(USER);
  });

  it('answers 400 for a leave token, junk or no token', async () => {
    expect((await post(signToken('123e4567-e89b-42d3-a456-426614174000', 'leave'))).status).toBe(400);
    expect((await post('junk')).status).toBe(400);
    expect((await post()).status).toBe(400);
    expect(clearMock).not.toHaveBeenCalled();
  });

  it('answers 503 when clearing fails', async () => {
    clearMock.mockResolvedValue(false);
    expect((await post(signToken(USER, 'trip-emails-off'))).status).toBe(503);
  });
});
