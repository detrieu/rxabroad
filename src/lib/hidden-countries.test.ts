import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { COUNTRIES, DRUGS, SYMPTOMS, getCountryBySlug, isCountryCode } from '@/data';
import { COUNTRIES as ALL, SHOWN_COUNTRIES } from '@/data/countries';
import { indexableDrugCountryPaths } from './indexing';
import { currentFingerprints, ruleFingerprint } from './rule-alerts';
import { drugMatches, visibleCountries } from './search';
import { countryStaticParams, drugCountryStaticParams } from './static-params';

const HIDDEN = ['ID', 'GR'] as const;
const SLUGS = ['indonesia', 'greece'];

describe('Indonesia and Greece stay hidden', () => {
  it('are entry-rules and hidden in the full list', () => {
    for (const code of HIDDEN) {
      expect(ALL.find((c) => c.code === code)).toMatchObject({ kind: 'entry-rules', hidden: true });
    }
  });
  it('are not in the shown lists', () => {
    for (const list of [SHOWN_COUNTRIES, COUNTRIES]) {
      expect(list.some((c) => (HIDDEN as readonly string[]).includes(c.code))).toBe(false);
      expect(list.some((c) => SLUGS.includes(c.slug))).toBe(false);
    }
  });
  it('are not found by slug or code', () => {
    for (const s of SLUGS) expect(getCountryBySlug(s)).toBeUndefined();
    for (const c of HIDDEN) expect(isCountryCode(c)).toBe(false);
  });
  it('are not in search', () => {
    for (const drug of DRUGS) {
      for (const q of ['Indonesia', 'Greece']) {
        const hits = drugMatches(drug, q).countryHits;
        expect(hits.ID).toBeUndefined();
        expect(hits.GR).toBeUndefined();
      }
    }
    const codes = visibleCountries(drugMatches(DRUGS[0], ''), '', new Set()).map((c) => c.code as string);
    expect(codes).not.toContain('ID');
    expect(codes).not.toContain('GR');
  });
  it('are not in the sitemap', () => {
    expect(indexableDrugCountryPaths(DRUGS, COUNTRIES).some((p) => SLUGS.some((s) => p.endsWith(`/${s}`)))).toBe(false);
    const urls = sitemap().map((e) => e.url);
    expect(urls.some((u) => SLUGS.some((s) => u.includes(s)))).toBe(false);
    expect(urls).toHaveLength(7 + DRUGS.length + COUNTRIES.length + indexableDrugCountryPaths(DRUGS, COUNTRIES).length + SYMPTOMS.length);
  });
  it('are not in the static params, so their pages 404', () => {
    const country = countryStaticParams();
    const drug = drugCountryStaticParams();
    expect(country.some((p) => SLUGS.includes(p.slug))).toBe(false);
    expect(drug.some((p) => SLUGS.includes(p.slug))).toBe(false);
    expect(country).toHaveLength(COUNTRIES.length);
    expect(drug).toHaveLength(DRUGS.length * COUNTRIES.length);
  });
  it('have no rule fingerprints', () => {
    const rows = currentFingerprints();
    expect(rows.some((r) => (HIDDEN as readonly string[]).includes(r.country))).toBe(false);
    for (const code of HIDDEN) expect(ruleFingerprint(DRUGS[0], code)).toBeNull();
  });
});
