import { describe, expect, it } from 'vitest';
import type { Country, CountryEntry, Drug } from '@/data';
import {
  COUNTRIES, DRUGS, ENTRY_RULES_BRAND, IN_PROGRESS_NOTE, bannerNote, entryFor, entryForCountry, getDrug, hasName,
  isEntryRules, riskFirst, visibleDrugs,
} from './index';

const co = (code: string) => ({ code, slug: code.toLowerCase(), name: code }) as unknown as Country;
const entry = (status: string): CountryEntry =>
  ({ brand: 'X', status, confidence: 'low', note: null, source: null }) as unknown as CountryEntry;
const drugWith = (statuses: Record<string, string>) =>
  ({ id: 'd', countries: Object.fromEntries(Object.entries(statuses).map(([k, v]) => [k, entry(v)])) }) as unknown as Drug;
const codes = (list: Country[]) => list.map((c) => c.code);

describe('riskFirst', () => {
  it('puts banned, controlled and Rx first and keeps the rest in order', () => {
    const drug = drugWith({ A: 'OTC', B: 'MIXED', C: 'RX', D: 'CONTROLLED', E: 'BANNED', F: 'PHARMACY' });
    const out = riskFirst(drug, ['A', 'B', 'C', 'D', 'E', 'F'].map(co));
    expect(codes(out)).toEqual(['E', 'D', 'C', 'A', 'B', 'F']);
  });

  it('keeps input order within a group', () => {
    const drug = drugWith({ A: 'CONTROLLED', B: 'OTC', C: 'CONTROLLED' });
    expect(codes(riskFirst(drug, ['B', 'A', 'C'].map(co)))).toEqual(['A', 'C', 'B']);
  });

  it('places a country with no entry with the rest', () => {
    const drug = drugWith({ A: 'OTC', C: 'RX' });
    expect(codes(riskFirst(drug, ['A', 'B', 'C'].map(co)))).toEqual(['C', 'A', 'B']);
  });

  it('returns a new array and leaves the input alone', () => {
    const drug = drugWith({ A: 'OTC', B: 'BANNED' });
    const input = ['A', 'B'].map(co);
    const out = riskFirst(drug, input);
    expect(out).not.toBe(input);
    expect(codes(input)).toEqual(['A', 'B']);
  });

  it('keeps the order when nothing is restricted', () => {
    const drug = drugWith({ A: 'OTC', B: 'MIXED', C: 'PHARMACY' });
    expect(codes(riskFirst(drug, ['C', 'A', 'B'].map(co)))).toEqual(['C', 'A', 'B']);
  });
});

describe('visibleDrugs', () => {
  const list = [
    { id: 'a', countries: { ES: entry('OTC'), XX: entry('RX') } },
    { id: 'b', hidden: true, countries: { ES: entry('OTC') } },
  ] as unknown as Drug[];

  it('drops hidden drugs and strips hidden countries', () => {
    const out = visibleDrugs(list, new Set(['XX']));
    expect(out.map((d) => d.id)).toEqual(['a']);
    expect(Object.keys(out[0].countries)).toEqual(['ES']);
  });
  it('leaves the input alone', () => {
    visibleDrugs(list, new Set(['XX']));
    expect(Object.keys(list[0].countries)).toEqual(['ES', 'XX']);
  });
});

describe('DRUGS', () => {
  it('has no hidden drug', () => expect(DRUGS.every((d) => !d.hidden)).toBe(true));
  it('still resolves a real id', () => expect(getDrug('ibuprofen')?.id).toBe('ibuprofen'));
});

const kindCo = (kind?: 'full' | 'entry-rules') => ({ code: 'XX', slug: 'xx', name: 'Testland', kind }) as unknown as Country;
const rawDrug = (e?: Partial<CountryEntry>) =>
  ({ id: 'd', countries: e ? { XX: { ...entry('RX'), ...e } } : {} }) as unknown as Drug;
const FALLBACK = { brand: 'Unavailable', status: 'UNCONFIRMED', confidence: 'low', note: null, source: null };

describe('entryForCountry', () => {
  it('returns the same object for a full country', () => {
    const d = rawDrug({});
    expect(entryForCountry(d, kindCo('full'))).toBe((d.countries as Record<string, CountryEntry>).XX);
  });
  it('returns the fallback shape for a full country with no entry', () => {
    expect(entryForCountry(rawDrug(), kindCo())).toEqual(FALLBACK);
  });
  it('replaces "Not known" in an entry-rules country and leaves the input alone', () => {
    const d = rawDrug({ brand: 'Not known', status: 'BANNED', note: 'n', source: 's' });
    const out = entryForCountry(d, kindCo('entry-rules'));
    expect(out.brand).toBe(ENTRY_RULES_BRAND);
    expect(out).toMatchObject({ status: 'BANNED', note: 'n', source: 's' });
    expect((d.countries as Record<string, CountryEntry>).XX.brand).toBe('Not known');
  });
  it('replaces "Not sold here" in an entry-rules country', () => {
    expect(entryForCountry(rawDrug({ brand: 'Not sold here' }), kindCo('entry-rules')).brand).toBe(ENTRY_RULES_BRAND);
  });
  it('uses the placeholder and UNCONFIRMED with no entry', () => {
    const out = entryForCountry(rawDrug(), kindCo('entry-rules'));
    expect(out.brand).toBe(ENTRY_RULES_BRAND);
    expect(out.status).toBe('UNCONFIRMED');
  });
  it('keeps a real brand', () => {
    const d = rawDrug({ brand: 'Panadol' });
    expect(entryForCountry(d, kindCo('entry-rules'))).toBe((d.countries as Record<string, CountryEntry>).XX);
  });
});

describe('hasName', () => {
  const withBrand = (brand: string) => ({ ...entry('RX'), brand });
  it('is false for the entry-rules placeholder', () => expect(hasName(withBrand(ENTRY_RULES_BRAND))).toBe(false));
  it('is true for a name and false for the other placeholders', () => {
    expect(hasName(withBrand('X'))).toBe(true);
    expect(hasName(withBrand('Not known'))).toBe(false);
    expect(hasName(withBrand('Not sold here'))).toBe(false);
  });
});

describe('isEntryRules', () => {
  it('is true only for entry-rules', () => {
    expect(isEntryRules(kindCo('entry-rules'))).toBe(true);
    expect(isEntryRules(kindCo('full'))).toBe(false);
    expect(isEntryRules(kindCo())).toBe(false);
  });
});

describe('bannerNote', () => {
  it('names the country for an entry-rules country', () => {
    expect(bannerNote(kindCo('entry-rules'))).toBe(
      'Local brand names for Testland are not checked yet. These pages cover what you can bring in.',
    );
  });
  it('is the in-progress note for a full country', () => expect(bannerNote(kindCo('full'))).toBe(IN_PROGRESS_NOTE));
});

describe('entryFor regression', () => {
  it('returns the stored entry or the fallback for every shown pair', () => {
    for (const d of DRUGS) {
      for (const c of COUNTRIES) {
        const raw = d.countries[c.code];
        if (raw) expect(entryFor(d, c.code)).toBe(raw);
        else expect(entryFor(d, c.code)).toEqual(FALLBACK);
      }
    }
  });
  it('shows no entry-rules country yet', () => {
    expect(COUNTRIES.some((c) => (c as Country).kind === 'entry-rules')).toBe(false);
  });
});
