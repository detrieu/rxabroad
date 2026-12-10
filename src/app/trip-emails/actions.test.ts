import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/trip-emails', () => ({ clearTripEmailsConsent: vi.fn() }));

import { signToken } from '@/lib/email/tokens';
import { clearTripEmailsConsent } from '@/lib/trip-emails';
import { stopTripEmails } from './actions';

const clearMock = vi.mocked(clearTripEmailsConsent);
const USER = 'user_2abcXYZ';
const form = (t?: string | null) => {
  const f = new FormData();
  if (t != null) f.set('t', t);
  return f;
};

beforeEach(() => {
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
  clearMock.mockReset().mockResolvedValue(true);
});

describe('stopTripEmails', () => {
  it('turns trip emails off with a good token', async () => {
    expect(await stopTripEmails('idle', form(signToken(USER, 'trip-emails-off')))).toBe('done');
    expect(clearMock).toHaveBeenCalledWith(USER);
  });

  it('rejects junk, the wrong purpose and a missing token', async () => {
    expect(await stopTripEmails('idle', form('junk'))).toBe('bad');
    expect(await stopTripEmails('idle', form(signToken('123e4567-e89b-42d3-a456-426614174000', 'leave')))).toBe('bad');
    expect(await stopTripEmails('idle', form())).toBe('bad');
    expect(clearMock).not.toHaveBeenCalled();
  });

  it('reports a failure to clear', async () => {
    clearMock.mockResolvedValue(false);
    expect(await stopTripEmails('idle', form(signToken(USER, 'trip-emails-off')))).toBe('bad');
  });
});
