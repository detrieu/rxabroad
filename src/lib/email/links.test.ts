import { beforeEach, describe, expect, it } from 'vitest';
import { SITE_URL } from '@/lib/site';
import { subscriberLinks, unsubscribeHeaders } from './links';
import { verifyToken } from './tokens';

const ID = '123e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
});

describe('subscriberLinks', () => {
  it('is null without the secret', () => {
    delete process.env.UPDATES_TOKEN_SECRET;
    expect(subscriberLinks(ID)).toBeNull();
  });

  it('builds the three URLs with valid tokens', () => {
    const links = subscriberLinks(ID)!;
    expect(links.confirmUrl.startsWith(`${SITE_URL}/updates/confirm?t=`)).toBe(true);
    expect(links.leaveUrl.startsWith(`${SITE_URL}/updates/leave?t=`)).toBe(true);
    expect(links.oneClickUrl.startsWith(`${SITE_URL}/api/updates/leave?t=`)).toBe(true);
    expect(verifyToken(links.confirmUrl.split('?t=')[1], 'confirm')).toBe(ID);
    expect(verifyToken(links.leaveUrl.split('?t=')[1], 'leave')).toBe(ID);
    expect(verifyToken(links.oneClickUrl.split('?t=')[1], 'leave')).toBe(ID);
  });

  it('builds the RFC 8058 headers', () => {
    expect(unsubscribeHeaders('https://x.test/a?t=1')).toEqual({
      'List-Unsubscribe': '<https://x.test/a?t=1>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
  });
});
