import { describe, expect, it } from 'vitest';
import { COUNTRIES, DRUGS, type Country, type CountryEntry, type Drug } from '@/data';
import { indexableDrugCountryPaths, isIndexable } from './indexing';

const co = (code: string, kind?: 'full' | 'entry-rules') =>
  ({ code, slug: code.toLowerCase(), name: code, kind }) as unknown as Country;
const entry = (status: string, brand = 'Not known'): CountryEntry =>
  ({ brand, status, confidence: 'low', note: null, source: null }) as unknown as CountryEntry;
const drugWith = (id: string, entries: Record<string, CountryEntry>) =>
  ({ id, generic: id, countries: entries }) as unknown as Drug;

const FULL = co('XX', 'full');
const RULES = co('XY', 'entry-rules');

describe('isIndexable', () => {
  it('is true for a full country with no entry', () => expect(isIndexable(drugWith('a', {}), FULL)).toBe(true));
  it('is true for entry-rules with a carry answer', () => {
    expect(isIndexable(drugWith('a', { XY: entry('CONTROLLED') }), RULES)).toBe(true);
  });
  it('is true for entry-rules with a ruled status and no carry answer', () => {
    expect(isIndexable(drugWith('a', { XY: entry('RX') }), RULES)).toBe(true);
  });
  it('is false for entry-rules, UNCONFIRMED and no carry answer', () => {
    expect(isIndexable(drugWith('a', { XY: entry('UNCONFIRMED') }), RULES)).toBe(false);
    expect(isIndexable(drugWith('a', {}), RULES)).toBe(false);
  });
});

describe('indexableDrugCountryPaths', () => {
  it('leaves out only the unconfirmed entry-rules page, in order', () => {
    const drugs = [
      drugWith('a', { XX: entry('OTC', 'X'), XY: entry('UNCONFIRMED') }),
      drugWith('b', { XX: entry('OTC', 'X'), XY: entry('RX') }),
    ];
    expect(indexableDrugCountryPaths(drugs, [FULL, RULES])).toEqual(['/drug/a/xx', '/drug/b/xx', '/drug/b/xy']);
  });
  it('keeps every real page', () => {
    expect(indexableDrugCountryPaths(DRUGS, COUNTRIES)).toHaveLength(DRUGS.length * COUNTRIES.length);
    for (const d of DRUGS) for (const c of COUNTRIES) expect(isIndexable(d, c)).toBe(true);
  });
});
