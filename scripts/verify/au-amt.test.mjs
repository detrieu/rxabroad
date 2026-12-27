import fs from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STATUS } from '@/data/status';
import { ingredientKeys } from './lib.mjs';
import { discover, open, registry, verify } from './au-amt.mjs';

const read = (file) => fs.readFileSync(new URL(`./fixtures/au-amt/${file}`, import.meta.url), 'utf8');

// open() unzips the Poisons Standard: serve the index XML instead. It refuses an index under 1,000 entries,
// so filler entries go in front of the ones the tests read.
const unzip = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({ execFileSync: unzip }));

const LEGISLATION = JSON.parse(read('legislation.json'));
const FHIR = JSON.parse(read('fhir.json'));

/** Serves fixtures and throws on anything else, so nothing reaches the network. */
const createClient = () => ({
  json: async (url) => {
    if (url.startsWith('https://api.prod.legislation.gov.au/v1/titles(')) return LEGISLATION.title;
    if (url.startsWith('https://api.prod.legislation.gov.au/v1/Documents?')) return LEGISLATION.documents;
    const u = new URL(url);
    if (u.hostname === 'r4.ontoserver.csiro.au') {
      const ecl = u.searchParams.get('url').split('ecl/')[1];
      const filter = u.searchParams.get('filter');
      if (filter) return FHIR.substances[filter] ? { expansion: { contains: [{ code: FHIR.substances[filter], display: filter }] } } : { expansion: {} };
      const code = ecl.match(/\* = \((\d+) OR/)?.[1];
      if (code in FHIR.products) return { expansion: { contains: FHIR.products[code] } };
    }
    throw new Error(`unexpected URL: ${url}`);
  },
  buffer: async (url) => {
    if (url.startsWith('https://api.prod.legislation.gov.au/v1/documents(')) return Buffer.from('PK');
    throw new Error(`unexpected URL: ${url}`);
  },
});

beforeAll(async () => {
  const filler = Array.from({ length: 1000 }, (_, i) => `<w:p><w:r><w:t>FILLER ${i}</w:t></w:r></w:p><w:p><w:r><w:t>Schedule 4</w:t></w:r></w:p>`).join('');
  unzip.mockReturnValue(read('index.xml').replace('<w:t>INDEX</w:t></w:r></w:p>', `<w:t>INDEX</w:t></w:r></w:p>${filler}`));
  await open({ createClient });
});

const drug = (id, generic) => ({ id, generic, atc: 'X' });
const ibuprofen = drug('ibuprofen', 'Ibuprofen');
const COMBO = 'The Poisons Standard index lists single substances, so it doesn\'t show the class of a combination';

describe('au-amt discover', () => {
  it('lists AMT products and reads the schedules', async () => {
    const r = await discover({ drug: ibuprofen });
    expect(r.products).toHaveLength(2);
    for (const p of r.products) {
      expect(Object.keys(p)).toEqual(['name', 'id', 'url', 'legalClass', 'status']);
      expect(Object.keys(STATUS)).toContain(p.status);
      expect(p).toMatchObject({ url: registry.url, legalClass: '', status: 'UNCONFIRMED' });
    }
    expect(r.searched).toBe('ibuprofen');
    expect(r.url).toBe(registry.url);
    expect(r.registryStatus).toBe('MIXED'); // schedules 2 and 4
    expect(r.statusEvidence).toEqual({ source: 'Poisons Standard June 2026 index', schedules: [2, 4] });
    expect(r).not.toHaveProperty('note');
    expect(r).not.toHaveProperty('localName');
  });

  it.each([
    ['oxycodone', 'Oxycodone', 'CONTROLLED'], // 8
    ['codeine', 'Codeine', 'CONTROLLED'], // 2, 3, 4 and 8
    ['loratadine', 'Loratadine', 'NO_RX'], // 2 and 3
    ['albuterol', 'Albuterol', 'MIXED'], // 3 and 4
  ])('reads %s as %s', async (id, generic, status) => {
    const r = await discover({ drug: drug(id, generic) });
    expect(r.registryStatus).toBe(status);
  });

  it('lists only products with every ingredient for a combination drug, with no status', async () => {
    const r = await discover({ drug: drug('hydrocodone', 'Hydrocodone / Paracetamol combination') });
    expect(r.products.map((p) => p.name)).toEqual(['Hydro Para tablet']);
    expect(r.searched).toBe('hydrocodone, paracetamol');
    expect(r.registryStatus).toBeNull();
    expect(r.statusEvidence).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe(COMBO);
  });

  it('names a substance the AMT does not have', async () => {
    const r = await discover({ drug: drug('zzz', 'Zzz') });
    expect(r.products).toEqual([]);
    expect(r.registryStatus).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('No AMT substance named "zzz". Not in the Poisons Standard index under "ZZZ": legal status unknown');
  });

  it('suggests nothing for an indexed substance with no products', async () => {
    const r = await discover({ drug: drug('cannabidiol', 'Cannabidiol (CBD)') });
    expect(r.products).toEqual([]);
    expect(r.registryStatus).toBe('MIXED');
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('No products with this ingredient found in Australian Medicines Terminology and Poisons Standard');
  });

  it('says when the name is missing from the index', async () => {
    const r = await discover({ drug: drug('mystery', 'Mystery') });
    expect(r.products).toHaveLength(1);
    expect(r.registryStatus).toBeNull();
    expect(r.suggestedStatus).toBeNull();
    expect(r.note).toBe('Not in the Poisons Standard index under "MYSTERY": legal status unknown');
  });

  it('says when the name is listed under no medicine schedule', async () => {
    const r = await discover({ drug: drug('poison', 'Poison') });
    expect(r.registryStatus).toBeNull();
    expect(r.note).toBe('Listed in the Poisons Standard index, but under no medicine schedule');
  });

  it('gives the AMT name as localName, but not for a component', async () => {
    expect((await discover({ drug: drug('albuterol', 'Albuterol') })).localName).toBe('salbutamol');
    const ors = await discover({ drug: drug('oral-rehydration-salts', 'Oral rehydration salts') });
    expect(ors.registryStatus).toBe('OTC');
    expect(ors).not.toHaveProperty('localName');
  });

  it('matches what verify() reports for the same drug', async () => {
    const d = await discover({ drug: ibuprofen });
    const v = await verify({ drug: ibuprofen, parsed: { kind: 'generic', names: [] }, keys: ingredientKeys(ibuprofen) });
    expect(v.registryStatus).toBe(d.registryStatus);
    expect(v.statusEvidence).toEqual(d.statusEvidence);
  });
});

describe('au-amt verify with a brand', () => {
  it('returns the full result', async () => {
    const r = await verify({ drug: ibuprofen, parsed: { kind: 'brand', names: ['Nurofen'] }, keys: ingredientKeys(ibuprofen) });
    expect(r).toEqual({
      ingredient: { registered: true, id: '100', url: registry.url, registeredProducts: 2, searched: 'ibuprofen' },
      brands: [{ name: 'Nurofen', id: '1001', url: registry.url, confirmed: true, note: null, matched: 'Nurofen 200 mg tablet', products: ['Nurofen 200 mg tablet'] }],
      registryStatus: 'MIXED',
      statusEvidence: { source: 'Poisons Standard June 2026 index', schedules: [2, 4] },
      flags: [],
    });
  });
});
