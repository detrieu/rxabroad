import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as au from '../../scripts/verify/au-amt.mjs';
import * as ca from '../../scripts/verify/ca-dpd.mjs';
import * as gb from '../../scripts/verify/gb-mhra.mjs';
import { loadDmd } from '../../scripts/verify/gb-dmd.mjs';
import * as ie from '../../scripts/verify/ie-hpra.mjs';
import { hasEveryIngredient, isCombo, loadDrugs } from '../../scripts/verify/lib.mjs';
import * as us from '../../scripts/verify/us-rxnorm.mjs';
import { proposeRows } from '../../scripts/proposals/lib.mjs';
import { STATUS } from '@/data/status';

// Nothing here reaches the network, the cache or .env.local: every client is fake, unzip and dm+d are mocked.
const unzip = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({ execFileSync: unzip }));
vi.mock('../../scripts/verify/gb-dmd.mjs', () => ({ loadDmd: vi.fn() }));

type Drug = { id: string; generic: string; atc: string; hidden?: boolean };
const drugs: Drug[] = loadDrugs();

/** What the registry answers to every data request: a 404 (null) or a body with no results. */
let answer: null | Record<string, never> | never[] = null;

const createClient = () => ({
  json: async (url: string) => {
    if (url.endsWith('version.json')) return { version: 'test' };
    if (url.includes('/titles(')) return { id: 'T', name: 'Poisons Standard test', isInForce: true };
    if (url.includes('/Documents?')) {
      return { value: [{ type: 'Primary', format: 'Word', titleId: 'T', start: '2026-01-01', retrospectiveStart: '2026-01-01', rectificationVersionNumber: 0, uniqueTypeNumber: 0, volumeNumber: 0 }] };
    }
    return answer;
  },
  buffer: async () => Buffer.from('PK'),
  // One blank product: the Irish adapter refuses a list with none.
  text: async () => '<Products><Product></Product></Products>',
});

beforeAll(async () => {
  const entries = Array.from({ length: 1000 }, (_, i) => `<w:p><w:t>FILLER ${i}</w:t></w:p><w:p><w:t>Schedule 4</w:t></w:p>`).join('');
  unzip.mockReturnValue(`<w:p><w:t>INDEX</w:t></w:p>${entries}`);
  vi.mocked(loadDmd).mockResolvedValue({ releaseDate: '2026-01-01', products: [] });
  for (const adapter of [us, ca, gb, ie, au]) await adapter.open({ createClient });
});

type Draft = { products: unknown[]; registryStatus: string | null; suggestedStatus?: string | null; note?: string };
type Adapter = { discover: (query: { drug: Drug }) => Promise<Draft> };

const adapters: Record<string, Adapter> = { US: us, CA: ca, GB: gb, IE: ie, AU: au };

describe.each(Object.entries(adapters))('%s discover() on an empty registry', (code, adapter) => {
  // DPD answers a list, so its empty answer is [] rather than an object with no results.
  const empty = code === 'CA' ? [] : {};
  it.each([['404', null], ['an empty body', empty]] as const)('lists nothing and suggests nothing for every drug (%s)', async (_, body) => {
    answer = body;
    for (const drug of drugs) {
      // discover() must not read the current entries.
      const guarded = new Proxy(drug, {
        get(target, key) {
          if (key === 'countries') throw new Error('discover() read drug.countries');
          return Reflect.get(target, key);
        },
      });
      const r = await adapter.discover({ drug: guarded });
      expect(r.products, drug.id).toEqual([]);
      expect(r.suggestedStatus, drug.id).toBeNull();
      expect(r.note, drug.id).toBeTruthy();
      expect(r.note, drug.id).not.toMatch(/[—–]/);
      expect(r.registryStatus, drug.id).not.toBe('UNAVAILABLE');
    }
  });

  it('drafts a sheet row with a blank suggested_status for each hidden drug', async () => {
    answer = null;
    const { rows } = await proposeRows({ adapter, drugs, code, newOnly: true, candidates: true, today: '2026-12-27', drugId: undefined, all: false });
    expect(rows).toHaveLength(drugs.filter((d) => d.hidden).length);
    for (const row of rows) {
      expect(row.suggested_status, row.drugId).toBe('');
      expect(['', ...Object.keys(STATUS), 'NO_RX'], row.drugId).toContain(row.registry_status);
    }
  });
});

describe('hasEveryIngredient on every combination in drugs.json', () => {
  const names: Record<string, string[]> = {
    amphetamine: ['AMPHETAMINE SULFATE', 'DEXTROAMPHETAMINE SACCHARATE'],
    hydrocodone: ['HYDROCODONE BITARTRATE', 'ACETAMINOPHEN'],
    'antibiotic-ointment': ['BACITRACIN ZINC', 'NEOMYCIN SULFATE', 'POLYMYXIN B SULFATE'],
    'atovaquone-proguanil': ['ATOVAQUONE', 'PROGUANIL HYDROCHLORIDE'],
    'birth-control-pill': ['LEVONORGESTREL', 'ETHINYL ESTRADIOL'],
  };
  const combos = drugs.filter(isCombo);

  it('has a case for each', () => {
    expect(combos.map((d) => d.id).sort()).toEqual(Object.keys(names).sort());
  });

  it.each(combos)('$id needs all of its ingredients', (drug) => {
    expect(hasEveryIngredient(drug, names[drug.id])).toBe(true);
    for (const one of names[drug.id]) expect(hasEveryIngredient(drug, [one])).toBe(false);
  });

  it('rejects a three-part ointment with one part swapped', () => {
    const ointment = combos.find((d) => d.id === 'antibiotic-ointment')!;
    expect(hasEveryIngredient(ointment, ['BACITRACIN', 'NEOMYCIN', 'PRAMOXINE'])).toBe(false);
  });
});
