import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUS } from '@/data/status';
import { IT_NAMES, discover, open, verify } from './it-aifa.mjs';

const ibuprofene = JSON.parse(fs.readFileSync(new URL('./fixtures/it-aifa/ibuprofene.json', import.meta.url), 'utf8'));

const SITE = 'https://medicinali.aifa.gov.it/';
const REST = 'https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/formadosaggio/ricerca';

/** Serves one fixture for any query, records the queries, and never touches the network. */
function fakeClient(response = ibuprofene) {
  const calls = [];
  return { calls, createClient: () => ({ json: async (url) => {
    const u = new URL(url);
    if (u.origin + u.pathname !== REST) throw new Error(`unexpected URL ${url}`);
    calls.push(u.searchParams.get('query'));
    return response;
  } }) };
}

describe('it-aifa discover', () => {
  it('keeps marketed forms that match by ATC or ingredient', async () => {
    const fake = fakeClient();
    await open({ createClient: fake.createClient });
    const r = await discover({ drug: { id: 'ibuprofen', generic: 'Ibuprofen', atc: 'M01AE01', countries: {} } });
    const marketedCount = ibuprofene.data.content.filter((f) => f.confezioni.some((c) => c.flagCommercio === 1)).length;
    expect(marketedCount).toBeLessThan(ibuprofene.data.content.length); // the fixture has an unmarketed form
    expect(r.products).toHaveLength(marketedCount);
    expect(fake.calls).toEqual(['Ibuprofene']);
    expect(r.searched).toBe('Ibuprofene');
    expect(r.localName).toBe(IT_NAMES.ibuprofen);
    expect(r.url).toBe(SITE);
    for (const p of r.products) {
      expect(Object.keys(STATUS)).toContain(p.status);
      expect(p.url).toBe(SITE);
    }
    // The first form has OTC packs only; its classes are joined without repeats.
    expect(r.products[0].legalClass).toBe('OTC');
    expect(r.products[0].status).toBe('OTC');
    expect(r.products[1].status).toBe('PHARMACY');
    expect(r.registryStatus).toBe('MIXED');
    expect(r.statusEvidence.source).toContain('AIFA');
  });

  it('turns a status it cannot assert into UNCONFIRMED', async () => {
    const mixed = structuredClone(ibuprofene);
    // A pack with classes OTC and SOP gives NO_RX in aggregate: not a Status.
    mixed.data.content = [{ ...mixed.data.content[0], confezioni: [
      { aic: '1', flagCommercio: 1, classiFornitura: ['OTC'] }, { aic: '2', flagCommercio: 1, classiFornitura: ['SOP'] },
    ] }];
    const fake = fakeClient(mixed);
    await open({ createClient: fake.createClient });
    const r = await discover({ drug: { id: 'ibuprofen', generic: 'Ibuprofen', atc: 'M01AE01', countries: {} } });
    expect(r.products[0].legalClass).toBe('OTC, SOP');
    expect(r.products[0].status).toBe('UNCONFIRMED');
    expect(r.registryStatus).toBe('NO_RX');
  });

  it('searches the English ingredient when only the ATC code is known, and keeps ATC matches', async () => {
    const response = structuredClone(ibuprofene);
    response.data.content.push({ ...structuredClone(response.data.content[0]), codiceAtc: ['N02BE01'], principiAttiviIt: ['PARACETAMOLO'] });
    const fake = fakeClient(response);
    await open({ createClient: fake.createClient });
    const drug = { id: 'new-ibuprofen', generic: 'Ibuprofen (NSAID)', atc: 'M01AE01', countries: {} };
    const r = await discover({ drug });
    expect(fake.calls).toEqual(['Ibuprofen']);
    expect(r.searched).toBe('Ibuprofen');
    expect(r).not.toHaveProperty('localName');
    const baseline = ibuprofene.data.content.filter((f) => f.confezioni.some((c) => c.flagCommercio === 1)).length;
    expect(r.products).toHaveLength(baseline);
  });

  it('returns a note and no products without a name or ATC code, and calls nothing', async () => {
    const fake = fakeClient();
    await open({ createClient: fake.createClient });
    const r = await discover({ drug: { id: 'nameless', generic: 'Nameless', atc: '', countries: {} } });
    expect(r).toEqual({ searched: null, url: SITE, products: [], registryStatus: null, statusEvidence: null, note: 'No Italian name or ATC code to search' });
    expect(fake.calls).toHaveLength(0);
  });

  it('leaves verify() reading the same forms', async () => {
    const fake = fakeClient();
    await open({ createClient: fake.createClient });
    const drug = { id: 'ibuprofen', generic: 'Ibuprofen', atc: 'M01AE01', countries: {} };
    const d = await discover({ drug });
    const v = await verify({ drug, parsed: { kind: 'generic', names: [] } });
    expect(v.ingredient.marketedForms).toBe(d.products.length);
    expect(v.registryStatus).toBe(d.registryStatus);
    expect(v.statusEvidence).toEqual(d.statusEvidence);
  });
});
