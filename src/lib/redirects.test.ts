import { describe, expect, it } from 'vitest';
import { MERGED_SYMPTOMS } from '@/data/symptoms';
import { CANONICAL_HOST_REDIRECT, siteRedirects } from './redirects';

describe('CANONICAL_HOST_REDIRECT', () => {
  it('is in siteRedirects, permanent, and points at rxabroad.com', () => {
    expect(siteRedirects()).toContain(CANONICAL_HOST_REDIRECT);
    expect(CANONICAL_HOST_REDIRECT.permanent).toBe(true);
    expect(CANONICAL_HOST_REDIRECT.has).toEqual([{ type: 'host', value: 'rxabroad\\.vercel\\.app' }]);
    expect(CANONICAL_HOST_REDIRECT.destination.startsWith('https://rxabroad.com/')).toBe(true);
  });

  it('matches only the exact production host', () => {
    const value = CANONICAL_HOST_REDIRECT.has![0].value!;
    const re = new RegExp('^' + value + '$');
    expect(re.test('rxabroad.vercel.app')).toBe(true);
    expect(re.test('rxabroad-git-x.vercel.app')).toBe(false);
    expect(re.test('rxabroadxvercel.app')).toBe(false);
  });

  it('leaves the webhook path alone', () => {
    const inner = CANONICAL_HOST_REDIRECT.source.match(/^\/:path\((.*)\)$/)![1];
    const re = new RegExp('^' + inner + '$');
    expect(re.test('api/webhooks')).toBe(false);
    expect(re.test('api/webhooks/clerk')).toBe(false);
    expect(re.test('')).toBe(true);
    expect(re.test('drug/paracetamol/japan')).toBe(true);
    expect(re.test('api/feedback')).toBe(true);
    expect(re.test('api/webhooksfoo')).toBe(true);
  });
});

describe('symptom redirects', () => {
  it('keeps every merged symptom redirect', () => {
    const all = siteRedirects();
    for (const [from, to] of Object.entries(MERGED_SYMPTOMS)) {
      expect(all).toContainEqual({ source: `/symptom/${from}`, destination: `/symptom/${to}`, permanent: true });
    }
  });
});
