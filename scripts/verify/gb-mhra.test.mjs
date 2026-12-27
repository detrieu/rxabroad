import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { STATUS } from '@/data/status';
import { loadDmd } from './gb-dmd.mjs';
import { ingredientKeys } from './lib.mjs';
import { discover, open, verify } from './gb-mhra.mjs';

// The real loader reads .env.local and calls NHS TRUD.
vi.mock('./gb-dmd.mjs', () => ({ loadDmd: vi.fn() }));

const GB = JSON.parse(fs.readFileSync(new URL('./fixtures/gb-mhra/gb.json', import.meta.url), 'utf8'));

/** Serves fixtures and throws on anything else, so nothing reaches the network. */
function fakeClient() {
  const client = { json: async (url) => {
    const u = new URL(url);
    const term = u.searchParams.get('search');
    if (u.hostname === 'mhraproducts4853.search.windows.net' && term in GB.mhra) return GB.mhra[term];
    throw new Error(`unexpected URL: ${url}`);
  } };
  return { createClient: () => client };
}

async function setup(dmd = GB.dmd) {
  vi.mocked(loadDmd).mockResolvedValue(dmd);
  await open({ createClient: fakeClient().createClient });
}

const drug = (id, generic) => ({ id, generic, atc: 'X' });
const ibuprofen = drug('ibuprofen', 'Ibuprofen');
const pageUrl = (text) => `https://products.mhra.gov.uk/search/?search=${encodeURIComponent(text)}&page=1`;
const NO_DMD = 'No legal status: the MHRA index doesn\'t carry it, and NHS dm+d needs TRUD_API_KEY';

describe('gb-mhra discover', () => {
  it('lists licensed products and reads the status from dm+d', async () => {
    await setup();
    const r = await discover({ drug: ibuprofen });
    expect(r.products).toHaveLength(3);
    for (const p of r.products) {
      expect(Object.keys(p)).toEqual(['name', 'id', 'url', 'legalClass', 'status']);
      expect(Object.keys(STATUS)).toContain(p.status);
      expect(p.legalClass).toBe('');
      expect(p.status).toBe('UNCONFIRMED');
    }
    expect(r.products[0]).toMatchObject({ id: 'PL 00063/0001', url: pageUrl('NUROFEN 200MG TABLETS') });
    expect(r.searched).toBe('ibuprofen');
    expect(r.url).toBe(pageUrl('ibuprofen'));
    expect(r.registryStatus).toBe('MIXED');
    expect(r.statusEvidence).toEqual({ source: 'NHS dm+d 2026-01-01, packs on the market', products: { OTC: 1, RX: 1 } });
    expect(r).not.toHaveProperty('note');
    expect(r).not.toHaveProperty('localName');
  });

  it('reports a controlled medicine', async () => {
    await setup();
    const r = await discover({ drug: drug('oxycodone', 'Oxycodone') });
    expect(r.registryStatus).toBe('CONTROLLED');
  });

  it('does not treat Schedule 5 as controlled', async () => {
    await setup();
    const r = await discover({ drug: drug('codeine', 'Codeine') });
    expect(r.registryStatus).toBe('PHARMACY');
    expect(r).not.toHaveProperty('suggestedStatus');
  });

  it('lists only products with every ingredient for a combination drug', async () => {
    await setup();
    const r = await discover({ drug: drug('hydrocodone', 'Hydrocodone / Paracetamol combination') });
    expect(r.products.map((p) => p.name)).toEqual(['HYDRO PARA']);
    expect(r.statusEvidence.products).toEqual({ RX: 1 });
    expect(r.registryStatus).toBe('RX');
  });

  it('gives no status when dm+d has the single drug only in combinations', async () => {
    await setup({ ...GB.dmd, products: GB.dmd.products.filter((p) => p.name === 'Nurofen Plus tablets') });
    const r = await discover({ drug: ibuprofen });
    expect(r.registryStatus).toBeNull();
    expect(r.statusEvidence).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('Only combination products found: they don\'t set the status of the single medicine');
  });

  it('notes no products and suggests nothing', async () => {
    await setup();
    const r = await discover({ drug: drug('nothing', 'Nothing') });
    expect(r.products).toEqual([]);
    expect(r.registryStatus).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('No products with this ingredient found in MHRA Products + NHS dm+d (UK). NHS dm+d lists no pack on the market for this medicine');
  });

  it('lists products but no status without dm+d', async () => {
    await setup(null);
    const r = await discover({ drug: ibuprofen });
    expect(r.products).toHaveLength(3);
    expect(r.registryStatus).toBeNull();
    expect(r.statusEvidence).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe(NO_DMD);
  });

  it('gives the British name of scopolamine as localName', async () => {
    await setup();
    const r = await discover({ drug: drug('scopolamine', 'Scopolamine (motion-sickness patch)') });
    expect(r.searched).toBe('hyoscine hydrobromide');
    expect(r.localName).toBe('hyoscine hydrobromide');
  });

  it('matches what verify() reports for the same drug', async () => {
    await setup();
    const d = await discover({ drug: ibuprofen });
    const v = await verify({ drug: ibuprofen, parsed: { kind: 'generic', names: [] }, keys: ingredientKeys(ibuprofen) });
    expect(v.registryStatus).toBe(d.registryStatus);
    expect(v.statusEvidence).toEqual(d.statusEvidence);
  });
});

describe('gb-mhra verify with a brand', () => {
  it('returns the full result', async () => {
    await setup();
    const r = await verify({ drug: ibuprofen, parsed: { kind: 'brand', names: ['Nurofen'] }, keys: ingredientKeys(ibuprofen) });
    const product = 'NUROFEN 200MG TABLETS, NUROFEN MIGRAINE';
    expect(r).toEqual({
      ingredient: { registered: true, id: 'PL 00063/0001', url: pageUrl('ibuprofen'), searched: 'ibuprofen', licensedProducts: 3 },
      brands: [{
        name: 'Nurofen', id: 'PL 00063/0001', url: pageUrl('Nurofen'), confirmed: true, note: null, matched: product,
        products: [{ licence: 'PL 00063/0001', product, substances: ['IBUPROFEN'] }],
      }],
      registryStatus: 'OTC',
      statusEvidence: { source: 'NHS dm+d 2026-01-01, packs on the market', products: { OTC: 1 } },
      flags: [],
    });
  });
});
