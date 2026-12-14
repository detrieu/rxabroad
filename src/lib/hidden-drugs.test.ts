import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { COUNTRIES, DRUGS, getDrug, isDrugId } from '@/data';
import drugsJson from '@/data/drugs.json';
import type { Drug } from '@/data/types';
import { indexableDrugCountryPaths } from './indexing';
import { currentFingerprints } from './rule-alerts';
import { drugMatches } from './search';
import { shareCard } from './share-card';
import { drugCountryStaticParams } from './static-params';

const IDS = [
  'codeine', 'zolpidem', 'diazepam', 'lorazepam', 'clonazepam', 'tirzepatide',
  'lisdexamfetamine', 'birth-control-pill', 'modafinil', 'pregabalin', 'testosterone', 'cannabidiol',
];
const rawDrugs = drugsJson as unknown as Drug[];

describe('twelve high-stakes medicines stay hidden', () => {
  it('are hidden in drugs.json, and each id is used once', () => {
    for (const id of IDS) {
      const found = rawDrugs.filter((d) => d.id === id);
      expect(found).toHaveLength(1);
      expect(found[0].hidden).toBe(true);
    }
  });
  // Entries arrive one ruling at a time while the medicine is still hidden. apply-proposals dates each one.
  it('have only entries a pharmacist ruled on', () => {
    for (const id of IDS) {
      for (const entry of Object.values(rawDrugs.find((d) => d.id === id)!.countries)) {
        expect(entry.reviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
  it('are not shown, and the shown count stays 82', () => {
    for (const id of IDS) {
      expect(DRUGS.some((d) => d.id === id)).toBe(false);
      expect(getDrug(id)).toBeUndefined();
      expect(isDrugId(id)).toBe(false);
    }
    expect(DRUGS).toHaveLength(82);
  });
  it('are not found by search', () => {
    const queries = [...IDS, ...IDS.map((id) => rawDrugs.find((d) => d.id === id)!.generic), 'Ambien', 'Valium', 'Lyrica'];
    for (const q of queries) {
      const hits = DRUGS.filter((d) => drugMatches(d, q).matches);
      for (const h of hits) expect(IDS).not.toContain(h.id);
    }
  });
  it('are not in the sitemap, indexable paths, static params or fingerprints', () => {
    const urls = sitemap().map((e) => e.url);
    const paths = indexableDrugCountryPaths(DRUGS, COUNTRIES);
    const params = drugCountryStaticParams();
    const fingerprints = currentFingerprints();
    for (const id of IDS) {
      expect(urls.some((u) => u.includes(`/drug/${id}`))).toBe(false);
      expect(paths.some((p) => p.includes(`/drug/${id}`))).toBe(false);
      expect(params.some((p) => p.id === id)).toBe(false);
      expect(fingerprints.some((f) => f.drugId === id)).toBe(false);
    }
  });
  it('have no share card', () => {
    for (const id of IDS) expect(shareCard(rawDrugs, id, 'japan')).toBeNull();
  });
});
