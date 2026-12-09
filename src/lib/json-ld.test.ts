import { describe, expect, it } from 'vitest';
import { COUNTRIES, DRUGS, entryFor } from '@/data';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import { countryJsonLd, drugInCountryJsonLd, drugJsonLd, serializeJsonLd, websiteJsonLd } from './json-ld';

type Node = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const graph = (data: object) => (data as { '@graph': Node[] })['@graph'];
const crumbs = (data: object) => graph(data).find((n) => n['@type'] === 'BreadcrumbList')!.itemListElement as Node[];

function walk(value: unknown, visit: (key: string, v: unknown) => void) {
  if (Array.isArray(value)) value.forEach((v) => walk(v, visit));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      visit(k, v);
      walk(v, visit);
    }
  }
}

describe('drugInCountryJsonLd', () => {
  const drug = DRUGS[0];
  const country = COUNTRIES[0];
  const entry = entryFor(drug, country.code);

  it('has the page url and three crumbs', () => {
    const data = drugInCountryJsonLd(drug, country, entry);
    const page = graph(data).find((n) => n['@type'] === 'MedicalWebPage')!;
    expect(page.url).toBe(`${SITE_URL}/drug/${drug.id}/${country.slug}`);
    expect(crumbs(data).map((c) => c.position)).toEqual([1, 2, 3]);
  });

  it('sets lastReviewed from verified, then reviewed, else omits it', () => {
    const page = (e: typeof entry) =>
      graph(drugInCountryJsonLd(drug, country, e)).find((n) => n['@type'] === 'MedicalWebPage')!;
    const verified = { registry: 'R', id: '1', url: 'https://example.org', checked: '2026-11-20', checks: [] };
    expect(page({ ...entry, verified, reviewed: '2026-10-02' }).lastReviewed).toBe('2026-11-20');
    expect(page({ ...entry, verified: undefined, reviewed: '2026-10-02' }).lastReviewed).toBe('2026-10-02');
    expect('lastReviewed' in page({ ...entry, verified: undefined, reviewed: undefined })).toBe(false);
  });
});

describe('drugInCountryJsonLd question-first options', () => {
  const drug = DRUGS[0];
  const country = COUNTRIES[0];
  const entry = entryFor(drug, country.code);
  const verified = { registry: 'R', id: '1', url: 'https://example.org', checked: '2026-11-20', checks: [] };
  const page = (e: typeof entry, opts?: { questionFirst: boolean; ruleCheckedAt?: string }) =>
    graph(drugInCountryJsonLd(drug, country, e, opts)).find((n) => n['@type'] === 'MedicalWebPage')!;

  it('names the page by the question only when question-first', () => {
    expect(page(entry).name).toBe(`${drug.generic} in ${country.name}`);
    expect(page(entry, { questionFirst: true }).name).toBe(`Can you bring ${drug.generic} into ${country.name}?`);
  });

  it('uses a later ruleCheckedAt, not an earlier one', () => {
    const e = { ...entry, verified, reviewed: undefined };
    expect(page(e, { questionFirst: true, ruleCheckedAt: '2026-12-01' }).lastReviewed).toBe('2026-12-01');
    expect(page(e, { questionFirst: true, ruleCheckedAt: '2026-11-01' }).lastReviewed).toBe('2026-11-20');
  });

  it('uses ruleCheckedAt when there is no entry date', () => {
    const e = { ...entry, verified: undefined, reviewed: undefined };
    expect(page(e, { questionFirst: true, ruleCheckedAt: '2026-12-01' }).lastReviewed).toBe('2026-12-01');
  });

  it('ignores ruleCheckedAt when not question-first', () => {
    const e = { ...entry, verified, reviewed: undefined };
    expect(page(e, { questionFirst: false, ruleCheckedAt: '2026-12-01' }).lastReviewed).toBe('2026-11-20');
  });
});

describe('drugJsonLd', () => {
  it('is a MedicalWebPage about a Drug with two crumbs', () => {
    const data = drugJsonLd(DRUGS[0]);
    expect(graph(data).find((n) => n['@type'] === 'MedicalWebPage')!.about['@type']).toBe('Drug');
    expect(crumbs(data)).toHaveLength(2);
  });
});

describe('countryJsonLd', () => {
  it('is a WebPage with two crumbs', () => {
    const country = COUNTRIES[0];
    const data = countryJsonLd(country);
    expect(graph(data).some((n) => n['@type'] === 'WebPage')).toBe(true);
    expect(crumbs(data)).toHaveLength(2);
    expect(crumbs(data)[1].item).toBe(`${SITE_URL}/country/${country.slug}`);
  });
});

describe('websiteJsonLd', () => {
  it('is a plain WebSite with no SearchAction', () => {
    const data = websiteJsonLd();
    expect(data).toEqual({ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL });
    expect('potentialAction' in data).toBe(false);
  });
});

describe('serializeJsonLd', () => {
  it('escapes <', () => {
    const out = serializeJsonLd({ name: '</script>' });
    expect(out).not.toContain('<');
    expect(out).toContain('\\u003c/script>');
  });
});

describe('no person in any builder', () => {
  it('has no Person, author or reviewedBy', () => {
    const all: object[] = [websiteJsonLd()];
    for (const c of COUNTRIES) all.push(countryJsonLd(c));
    for (const d of DRUGS) {
      all.push(drugJsonLd(d));
      for (const c of COUNTRIES) all.push(drugInCountryJsonLd(d, c, entryFor(d, c.code)));
    }
    for (const data of all) {
      walk(data, (k, v) => {
        expect(k).not.toBe('author');
        expect(k).not.toBe('reviewedBy');
        if (k === '@type') expect(v).not.toBe('Person');
      });
    }
  });
});
