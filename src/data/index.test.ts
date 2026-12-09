import { describe, expect, it } from 'vitest';
import type { Country, CountryEntry, Drug } from '@/data';
import { DRUGS, getDrug, riskFirst, visibleDrugs } from './index';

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
