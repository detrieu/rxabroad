import { describe, expect, it } from 'vitest';
import type { Country } from '@/data';
import { countryIntro } from './country-page';

const full = { code: 'JP', name: 'Testland', slug: 'testland' } as Country;
const rules = { ...full, kind: 'entry-rules' } as Country;

describe('countryIntro', () => {
  it('describes the rules for an entry-rules country, with no count', () => {
    const text = countryIntro(rules, 82);
    expect(text).toBe('Which common medicines are banned or controlled in Testland, and the rules for bringing your own.');
    expect(text).not.toMatch(/\d/);
  });
  it('gives the full text with the count for a full country', () => {
    expect(countryIntro(full, 82)).toBe(
      "What 82 common medicines are sold as in Testland, and whether you can buy them over the counter. Take extra care with anything controlled or banned if you're bringing your own.",
    );
  });
});
