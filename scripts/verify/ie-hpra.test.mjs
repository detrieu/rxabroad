import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { STATUS } from '@/data/status';
import { ingredientKeys } from './lib.mjs';
import { discover, open, registry, verify } from './ie-hpra.mjs';

const XML = fs.readFileSync(new URL('./fixtures/ie-hpra/list.xml', import.meta.url), 'utf8');

/** Serves the list and throws on anything else, so nothing reaches the network. */
const createClient = () => ({ text: async (url) => {
  if (url === 'https://www.hpra.ie/img/uploaded/swedocuments/latestHMlist.xml') return XML;
  throw new Error(`unexpected URL: ${url}`);
} });

beforeAll(() => open({ createClient }));

const drug = (id, generic, atc) => ({ id, generic, atc });
const ibuprofen = drug('ibuprofen', 'Ibuprofen', 'M01AE01');

describe('ie-hpra discover', () => {
  it('lists marketed products', async () => {
    const r = await discover({ drug: ibuprofen });
    expect(r.products.map((p) => p.id)).toEqual(['PA1/1', 'PA1/2']);
    for (const p of r.products) {
      expect(Object.keys(p)).toEqual(['name', 'id', 'url', 'legalClass', 'status']);
      expect(Object.keys(STATUS)).toContain(p.status);
      expect(p.url).toBe(registry.url);
    }
    expect(r.products[0].legalClass).toBe('Product not subject to medical prescription, Supply through non-pharmacy outlets and pharmacies');
    expect(r.products.map((p) => p.status)).toEqual(['OTC', 'RX']);
    expect(r.searched).toBe('IBUPROFEN');
    expect(r.url).toBe(registry.url);
    expect(r.registryStatus).toBe('MIXED');
    expect(r.statusEvidence).toEqual({ source: 'HPRA dispensing and supply status', products: { OTC: 1, RX: 1 } });
    expect(r).not.toHaveProperty('note');
    expect(r).not.toHaveProperty('localName');
  });

  it('reports a controlled medicine', async () => {
    const r = await discover({ drug: drug('oxycodone', 'Oxycodone', 'N02AA05') });
    expect(r.products[0].status).toBe('CONTROLLED');
    expect(r.registryStatus).toBe('CONTROLLED');
  });

  it('does not treat a Schedule 5 comment as controlled', async () => {
    const r = await discover({ drug: drug('codeine', 'Codeine', 'R05DA04') });
    expect(r.registryStatus).toBe('PHARMACY');
  });

  it('lists only products with every ingredient for a combination drug', async () => {
    const r = await discover({ drug: drug('hydrocodone', 'Hydrocodone / Paracetamol combination', 'R05DA03') });
    expect(r.products.map((p) => p.name)).toEqual(['Hydro para']);
    expect(r.statusEvidence.products).toEqual({ RX: 1 });
  });

  it('gives no status when a single drug exists only in combinations', async () => {
    const r = await discover({ drug: drug('loratadine', 'Loratadine', 'R06AX13') });
    expect(r.products).toHaveLength(1);
    expect(r.registryStatus).toBeNull();
    expect(r.statusEvidence).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('Only combination products found: they don\'t set the status of the single medicine');
  });

  it('notes no products and suggests nothing, also with a blank ATC code', async () => {
    const r = await discover({ drug: drug('nothing', 'Nothing', '') });
    expect(r.products).toEqual([]);
    expect(r.registryStatus).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('No products with this ingredient found in HPRA authorised medicines list (Ireland)');
  });

  it('leaves out products that are not marked as marketed', async () => {
    const r = await discover({ drug: drug('cetirizine', 'Cetirizine', 'R06AE07') });
    expect(r.products).toEqual([]);
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('Authorised in Ireland, but no product is marked as marketed');
  });

  it('gives no status for a product with an empty Status', async () => {
    const r = await discover({ drug: drug('melatonin', 'Melatonin', 'N05CH01') });
    expect(r.products[0]).toMatchObject({ legalClass: '', status: 'UNCONFIRMED' });
    expect(r.registryStatus).toBeNull();
  });

  it('matches what verify() reports for the same drug', async () => {
    const d = await discover({ drug: ibuprofen });
    const v = await verify({ drug: ibuprofen, parsed: { kind: 'generic', names: [] }, keys: ingredientKeys(ibuprofen) });
    expect(v.registryStatus).toBe(d.registryStatus);
    expect(v.statusEvidence).toEqual(d.statusEvidence);
  });
});

describe('ie-hpra verify with a brand', () => {
  it('returns the full result', async () => {
    const r = await verify({ drug: ibuprofen, parsed: { kind: 'brand', names: ['Nurofen'] }, keys: ingredientKeys(ibuprofen) });
    expect(r).toEqual({
      ingredient: { registered: true, id: 'PA1/1', url: registry.url, registeredProducts: 2, searched: 'IBUPROFEN' },
      brands: [{
        name: 'Nurofen', id: 'PA1/1', url: registry.url, confirmed: true, note: null, matched: 'Nurofen 200mg tablets',
        products: [{ licence: 'PA1/1', product: 'Nurofen 200mg tablets', marketed: 'Marketed', legal: 'OTC' }],
      }],
      registryStatus: 'OTC',
      statusEvidence: { source: 'HPRA dispensing and supply status', products: { OTC: 1 } },
      flags: [],
    });
  });
});

describe('ie-hpra open', () => {
  // HPRA served this on 25 December 2026. Read as a list, it would show that no medicine is sold in Ireland.
  it('stops when the list has no products', async () => {
    const empty = '<?xml version="1.0"?><Products schemaVersion="1.0" datePublished="2026-12-25T02:30:07" />';
    await expect(open({ createClient: () => ({ text: async () => empty }) })).rejects.toThrow('no products (published 2026-12-25)');
  });
});
