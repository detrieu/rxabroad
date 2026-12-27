import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUS } from '@/data/status';
import { ingredientKeys } from './lib.mjs';
import { discover, open, verify } from './us-rxnorm.mjs';

const NDC = JSON.parse(fs.readFileSync(new URL('./fixtures/us-rxnorm/ndc.json', import.meta.url), 'utf8'));
const IDS = { Ibuprofen: '1', Oxycodone: '2', Loratadine: '3', Hydrocodone: '4', Advil: '10', Nothing: '5', Paracetamol: '6' };
const NAMES = { 1: 'ibuprofen', 2: 'oxycodone', 3: 'loratadine', 4: 'hydrocodone', 5: 'nothing', 6: 'acetaminophen' };

/** Serves fixtures and throws on anything else, so nothing reaches the network. */
function fakeClient(ndc = NDC) {
  const calls = [];
  const client = { json: async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.hostname === 'api.fda.gov') {
      const name = url.match(/generic_name:"([^"]+)"/)?.[1];
      if (name in ndc) return ndc[name];
      if (name === 'nothing' || name === 'acetaminophen') return null;
    } else {
      const path = u.pathname.replace('/REST/', '');
      if (path === 'version.json') return { version: 'test' };
      if (path === 'rxcui.json') {
        const id = IDS[u.searchParams.get('name')];
        return { idGroup: id ? { rxnormId: [id] } : {} };
      }
      const [, id, what] = path.match(/^rxcui\/(\d+)\/(\w+)\.json$/) ?? [];
      if (what === 'properties') return { properties: { name: NAMES[id], tty: 'IN' } };
      if (what === 'related') return { relatedGroup: { conceptGroup: [{ conceptProperties: [{ rxcui: '1', name: 'ibuprofen' }] }] } };
      if (what === 'property') return { propConceptGroup: { propConcept: [{ propValue: 'M01AE01' }] } };
    }
    throw new Error(`unexpected URL: ${url}`);
  } };
  return { calls, createClient: () => client };
}

async function setup(ndc) {
  const fake = fakeClient(ndc);
  await open({ createClient: fake.createClient });
  fake.calls.length = 0;
  return fake;
}

const drug = (id, generic) => ({ id, generic, atc: 'M01AE01' });
const ibuprofen = drug('ibuprofen', 'Ibuprofen');
const pageUrl = (id) => `https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=${id}`;
const COMBO_ONLY = 'Only combination products found: they don\'t set the status of the single medicine';
const OTC_NOTE = 'openFDA has no behind-the-counter class, so OTC could also mean pharmacy only: no status suggested';

describe('us-rxnorm discover', () => {
  it('lists human products, without calling property.json', async () => {
    const fake = await setup();
    const r = await discover({ drug: ibuprofen });
    expect(r.products.map((p) => p.id)).toEqual(['0001-0001', '0001-0002', '0001-0003', '0001-0005']);
    for (const p of r.products) {
      expect(Object.keys(p)).toEqual(['name', 'id', 'url', 'legalClass', 'status']);
      expect(Object.keys(STATUS)).toContain(p.status);
      expect(p.url).toBe(pageUrl(1));
    }
    expect(r.products[1].name).toBe('IBUPROFEN');
    expect(r.products[1].legalClass).toBe('HUMAN PRESCRIPTION DRUG');
    expect(r.searched).toBe('Ibuprofen');
    expect(r.url).toBe(pageUrl(1));
    expect(r.registryStatus).toBe('MIXED');
    expect(r.statusEvidence).toEqual({ source: 'openFDA NDC directory', scope: 'ingredient', products: { OTC: 1, RX: 1 } });
    expect(r).not.toHaveProperty('note');
    expect(r).not.toHaveProperty('suggestedStatus');
    expect(r).not.toHaveProperty('localName');
    expect(fake.calls.some((c) => c.includes('property.json'))).toBe(false);
  });

  it('reports a controlled medicine with its DEA schedule', async () => {
    await setup();
    const r = await discover({ drug: drug('oxycodone', 'Oxycodone') });
    expect(r.products[0].legalClass).toBe('HUMAN PRESCRIPTION DRUG, DEA CII');
    expect(r.products[0].status).toBe('CONTROLLED');
    expect(r.registryStatus).toBe('CONTROLLED');
    expect(r).not.toHaveProperty('suggestedStatus');
  });

  it('suggests no status when some products are controlled but under the 10% share', async () => {
    const row = NDC.oxycodone.results[0];
    const plain = { ...row, product_ndc: 'x', dea_schedule: undefined };
    await setup({ oxycodone: { results: [row, ...Array(20).fill(plain)] } });
    const r = await discover({ drug: drug('oxycodone', 'Oxycodone') });
    expect(r.registryStatus).toBe('RX');
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('Some products are controlled: no status suggested');
  });

  it('keeps OTC as the registry status but suggests none', async () => {
    await setup();
    const r = await discover({ drug: drug('loratadine', 'Loratadine') });
    expect(r.registryStatus).toBe('OTC');
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe(OTC_NOTE);
  });

  it('lists only products with every ingredient for a combination drug', async () => {
    await setup();
    const r = await discover({ drug: drug('hydrocodone', 'Hydrocodone / Paracetamol combination') });
    expect(r.products.map((p) => p.name)).toEqual(['Norco']);
    expect(r.statusEvidence.products).toEqual({ CONTROLLED: 1 });
    expect(r).not.toHaveProperty('localName');
  });

  it('gives no status when a single drug exists only in combinations, kits included', async () => {
    await setup({ ibuprofen: { results: NDC.ibuprofen.results.slice(2) } });
    const r = await discover({ drug: ibuprofen });
    expect(r.products.map((p) => p.name)).toEqual(['Advil PM', 'Pain Kit']);
    expect(r.registryStatus).toBeNull();
    expect(r.statusEvidence).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe(COMBO_ONLY);
  });

  it('notes no products and suggests nothing', async () => {
    await setup();
    const r = await discover({ drug: drug('nothing', 'Nothing') });
    expect(r.products).toEqual([]);
    expect(r.registryStatus).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('No products with this ingredient found in RxNorm (U.S. National Library of Medicine)');
  });

  it('does not call openFDA for a name RxNorm does not have', async () => {
    const fake = await setup();
    const r = await discover({ drug: drug('zzz', 'Zzz') });
    expect(r).toEqual({
      searched: 'Zzz', url: 'https://mor.nlm.nih.gov/RxNav/', products: [], registryStatus: null, statusEvidence: null,
      suggestedStatus: null, note: 'Ingredient "Zzz" not found in RxNorm',
    });
    expect(fake.calls.some((c) => c.includes('api.fda.gov'))).toBe(false);
  });

  it('gives the US name as localName', async () => {
    await setup();
    const r = await discover({ drug: drug('paracetamol', 'Paracetamol') });
    expect(r.localName).toBe('acetaminophen');
  });

  it('says when openFDA returned its limit of listings', async () => {
    await setup({ ibuprofen: { results: Array(100).fill(NDC.ibuprofen.results[1]) } });
    const r = await discover({ drug: ibuprofen });
    expect(r.note).toBe('openFDA returned its limit of 100 listings, so this is a sample');
    expect(r).not.toHaveProperty('suggestedStatus');
  });

  it('matches what verify() reports for the same drug', async () => {
    await setup();
    const d = await discover({ drug: ibuprofen });
    const v = await verify({ drug: ibuprofen, parsed: { kind: 'generic', names: [] }, keys: ingredientKeys(ibuprofen) });
    expect(v.registryStatus).toBe(d.registryStatus);
    expect(v.statusEvidence).toEqual(d.statusEvidence);
  });
});

describe('us-rxnorm verify with a brand', () => {
  it('returns the full result', async () => {
    await setup();
    const r = await verify({ drug: ibuprofen, parsed: { kind: 'brand', names: ['Advil'] }, keys: ingredientKeys(ibuprofen) });
    expect(r).toEqual({
      ingredient: { registered: true, id: '1', name: 'ibuprofen', url: pageUrl(1), searched: 'Ibuprofen', atc: ['M01AE01'] },
      brands: [{ name: 'Advil', id: '10', url: pageUrl(10), via: 'exact', matched: 'Advil', ingredients: ['ibuprofen'], confirmed: true, note: null }],
      registryStatus: 'MIXED',
      statusEvidence: { source: 'openFDA NDC directory', scope: 'brand', products: { OTC: 1, RX: 1 } },
      flags: [],
      drugPatch: { rxcui: '1' },
    });
  });
});
