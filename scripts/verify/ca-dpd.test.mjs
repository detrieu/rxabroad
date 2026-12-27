import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUS } from '@/data/status';
import { ingredientKeys } from './lib.mjs';
import { discover, open, registry, verify } from './ca-dpd.mjs';

const DPD = JSON.parse(fs.readFileSync(new URL('./fixtures/ca-dpd/dpd.json', import.meta.url), 'utf8'));

/** Serves fixtures and throws on anything else, so nothing reaches the network. */
function fakeClient() {
  const calls = [];
  const client = { json: async (url) => {
    calls.push(url);
    const u = new URL(url);
    const endpoint = u.pathname.replace('/api/drug/', '').replace('/', '');
    const { id, ingredientname, brandname } = Object.fromEntries(u.searchParams);
    if (endpoint === 'activeingredient' && ingredientname in DPD.ingredients) return DPD.ingredients[ingredientname];
    if (endpoint === 'drugproduct' && brandname in DPD.brands) return DPD.brands[brandname];
    const p = DPD.products[id];
    if (p) {
      if (endpoint === 'status') return [{ status: p.status }];
      if (endpoint === 'drugproduct') return { brand_name: p.name, number_of_ais: String(p.ais.length), class_name: p.class ?? 'Human' };
      if (endpoint === 'activeingredient') return p.ais.map((ingredient_name) => ({ ingredient_name }));
      if (endpoint === 'schedule') return p.schedules.map((schedule_name) => ({ schedule_name }));
    }
    throw new Error(`unexpected URL: ${url}`);
  } };
  return { calls, createClient: () => client };
}

async function setup() {
  const fake = fakeClient();
  await open({ createClient: fake.createClient });
  return fake;
}

const drug = (id, generic) => ({ id, generic, atc: 'X' });
const ibuprofen = drug('ibuprofen', 'Ibuprofen');
const pageUrl = (code) => `https://health-products.canada.ca/dpd-bdpp/info?lang=eng&code=${code}`;

describe('ca-dpd discover', () => {
  it('lists marketed human products, newest first', async () => {
    await setup();
    const r = await discover({ drug: ibuprofen });
    expect(r.products.map((p) => p.name)).toEqual(['ADVIL', 'MOTRIN', 'IBUPROFEN TABLETS']);
    for (const p of r.products) {
      expect(Object.keys(p)).toEqual(['name', 'id', 'url', 'legalClass', 'status']);
      expect(Object.keys(STATUS)).toContain(p.status);
      expect(p.url).toBe(pageUrl(p.id));
    }
    expect(r.products[0]).toMatchObject({ legalClass: 'OTC', status: 'UNCONFIRMED' });
    expect(r.products[2]).toMatchObject({ legalClass: 'Prescription', status: 'RX' });
    expect(r.searched).toBe('ibuprofen');
    expect(r.url).toBe(pageUrl(3));
    expect(r.registryStatus).toBe('MIXED');
    expect(r.statusEvidence).toEqual({ source: 'DPD schedule, marketed products sampled', products: { NO_RX: 2, RX: 1 } });
    expect(r).not.toHaveProperty('note');
  });

  it('reports a controlled medicine', async () => {
    await setup();
    const r = await discover({ drug: drug('oxycodone', 'Oxycodone') });
    expect(r.products[0].legalClass).toBe('Narcotic (CDSA I), Prescription');
    expect(r.products[0].status).toBe('CONTROLLED');
    expect(r.registryStatus).toBe('CONTROLLED');
  });

  it('leaves NO_RX without a suggestion of its own', async () => {
    await setup();
    const r = await discover({ drug: drug('loratadine', 'Loratadine') });
    expect(r.registryStatus).toBe('NO_RX');
    expect(r).not.toHaveProperty('suggestedStatus');
  });

  it('gives no status for a Schedule D product alone', async () => {
    await setup();
    const r = await discover({ drug: drug('insulin-glargine', 'Insulin glargine') });
    expect(r.products[0].status).toBe('UNCONFIRMED');
    expect(r.registryStatus).toBeNull();
  });

  it('lists only products with every ingredient for a combination drug', async () => {
    await setup();
    const r = await discover({ drug: drug('hydrocodone', 'Hydrocodone / Paracetamol combination') });
    expect(r.products.map((p) => p.name)).toEqual(['VASOFRINIC']);
    expect(r.statusEvidence.products).toEqual({ CONTROLLED: 1 });
  });

  it('gives no status when a single drug exists only in combinations', async () => {
    await setup();
    const r = await discover({ drug: drug('codeine', 'Codeine') });
    expect(r.products).toHaveLength(1);
    expect(r.registryStatus).toBeNull();
    expect(r.statusEvidence).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('Only combination products found: they don\'t set the status of the single medicine');
  });

  it('notes no products, and drops a part-word match', async () => {
    await setup();
    for (const [id, generic] of [['nothing', 'Nothing'], ['omeprazole', 'Omeprazole']]) {
      const r = await discover({ drug: drug(id, generic) });
      expect(r.products).toEqual([]);
      expect(r.url).toBe(registry.url);
      expect(r.searched).toBe(id);
      expect(r.registryStatus).toBeNull();
      expect(r.suggestedStatus).toBeNull();
      expect(r.note).toBe('No products with this ingredient found in Health Canada Drug Product Database');
    }
  });

  it('drops veterinary and unmarketed products', async () => {
    await setup();
    const r = await discover({ drug: drug('cetirizine', 'Cetirizine') });
    expect(r.products).toEqual([]);
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('None of the 2 newest registrations checked (of 2) is a marketed product for this medicine');
  });

  it('gives acetaminophen as localName', async () => {
    await setup();
    const r = await discover({ drug: drug('paracetamol', 'Paracetamol') });
    expect(r.searched).toBe('acetaminophen');
    expect(r.localName).toBe('acetaminophen');
  });

  it('matches what verify() reports for the same drug', async () => {
    await setup();
    const d = await discover({ drug: ibuprofen });
    const v = await verify({ drug: ibuprofen, parsed: { kind: 'generic', names: [] }, keys: ingredientKeys(ibuprofen) });
    expect(v.registryStatus).toBe(d.registryStatus);
    expect(v.statusEvidence).toEqual(d.statusEvidence);
  });
});

describe('ca-dpd verify with a brand', () => {
  it('returns the full result', async () => {
    await setup();
    const r = await verify({ drug: ibuprofen, parsed: { kind: 'brand', names: ['Advil'] }, keys: ingredientKeys(ibuprofen) });
    expect(r).toEqual({
      ingredient: { registered: true, products: undefined },
      brands: [{
        name: 'Advil', id: 3, url: pageUrl(3), confirmed: true, note: null, matched: 'ADVIL',
        products: [{ code: 3, din: '00000003', product: 'ADVIL', single: true, legal: 'NO_RX' }],
      }],
      registryStatus: 'NO_RX',
      statusEvidence: { source: 'DPD schedule, marketed products sampled', products: { NO_RX: 1 } },
      flags: [],
    });
  });
});
