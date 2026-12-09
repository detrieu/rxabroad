import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUS } from '@/data/status';
import { discover, open, spanishName, verify } from './es-cima.mjs';

const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/es-cima/${name}.json`, import.meta.url), 'utf8'));
const FILES = { atc: fixture('atc-ibuprofen'), practiv1: fixture('practiv1-difenhidramina') };

/** A client that serves fixtures by query and throws on anything else, so nothing reaches the network. */
function fakeClient() {
  const calls = [];
  const client = {
    json: async (url) => {
      calls.push(url);
      const u = new URL(url);
      if (u.searchParams.get('pagina') !== '1') throw new Error(`unexpected page: ${url}`);
      if (u.searchParams.get('atc') === 'M01AE01') return FILES.atc;
      if (u.searchParams.get('practiv1') === 'difenhidramina') return FILES.practiv1;
      throw new Error(`unexpected URL: ${url}`);
    },
  };
  return { calls, createClient: () => client };
}

const ibuprofen = { id: 'ibuprofen', generic: 'Ibuprofen', atc: 'M01AE01', countries: {} };
const pageUrl = (id) => `https://cima.aemps.es/cima/publico/detalle.html?nregistro=${id}`;

describe('es-cima discover', () => {
  it('lists marketed products found by ATC code', async () => {
    const fake = fakeClient();
    await open({ createClient: fake.createClient });
    const r = await discover({ drug: ibuprofen });
    expect(r.products).toHaveLength(FILES.atc.resultados.length);
    for (const p of r.products) {
      expect(Object.keys(p)).toEqual(['name', 'id', 'url', 'legalClass', 'status']);
      expect(Object.keys(STATUS)).toContain(p.status);
      expect(p.url).toBe(pageUrl(p.id));
    }
    expect(r.products[0].legalClass).toBe('Sin Receta');
    expect(r.products[0].status).toBe('PHARMACY');
    expect(r.products[1].status).toBe('RX');
    expect(r.registryStatus).toBe('MIXED');
    expect(r.localName).toBe(spanishName(FILES.atc.resultados.map((m) => ({ vtm: m.vtm.nombre }))));
    expect(r.localName).toBe('ibuprofeno');
    expect(r.url).toBe(r.products[0].url);
    expect(r.searched).toBe('M01AE01');
    expect(r.statusEvidence.source).toBe('CIMA prescription condition (cpresc)');
    expect(fake.calls).toHaveLength(1);
  });

  it('searches by Spanish name for an ES_NAMES drug', async () => {
    const fake = fakeClient();
    await open({ createClient: fake.createClient });
    const r = await discover({ drug: { id: 'diphenhydramine', generic: 'Diphenhydramine', atc: 'R06AA02', countries: {} } });
    expect(fake.calls[0]).toContain('practiv1=difenhidramina');
    expect(r.searched).toBe('difenhidramina');
    expect(r.localName).toBe('difenhidramina');
    expect(r.products.length).toBeGreaterThan(0);
    expect(r.registryStatus).toBe('PHARMACY');
  });

  it('returns a note and no products without a name or ATC code, and calls nothing', async () => {
    const fake = fakeClient();
    await open({ createClient: fake.createClient });
    const r = await discover({ drug: { id: 'nameless', generic: 'Nameless', atc: '', countries: {} } });
    expect(r).toEqual({
      searched: null, url: 'https://cima.aemps.es/cima/publico/home.html', products: [], registryStatus: null,
      statusEvidence: null, note: 'No Spanish name or ATC code to search',
    });
    expect(fake.calls).toHaveLength(0);
  });

  it('matches what verify() reports for the same drug', async () => {
    const fake = fakeClient();
    await open({ createClient: fake.createClient });
    const d = await discover({ drug: ibuprofen });
    const v = await verify({ drug: ibuprofen, parsed: { kind: 'generic', names: [] } });
    expect(v.ingredient.registered).toBe(d.products.length > 0);
    expect(v.ingredient.searched).toBe(d.searched);
    expect(v.ingredient.localName).toBe(d.localName);
    expect(v.registryStatus).toBe(d.registryStatus);
    expect(v.statusEvidence).toEqual(d.statusEvidence);
    expect(v.ingredient.url).toBe(d.url);
  });
});
