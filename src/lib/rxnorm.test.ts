import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/data/drugs.json', () => ({
  default: [
    { id: 'shown-drug', generic: 'Shown', usAlt: null, cls: 'C', atc: 'X01', rxcui: '111', countries: {} },
    { id: 'hidden-drug', generic: 'Hidden', usAlt: null, cls: 'C', atc: 'X02', rxcui: '222', hidden: true, countries: {} },
  ],
}));

import { resolveUsName } from './rxnorm';

function stubRxNorm(rxcui: string) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const json = (body: unknown) => ({ ok: true, json: async () => body });
    if (url.includes('/rxcui.json')) return json({ idGroup: { rxnormId: [rxcui] } });
    if (url.includes('/properties.json')) return json({ properties: { rxcui, name: 'name', tty: 'IN' } });
    return json({ relatedGroup: { conceptGroup: [{ conceptProperties: [{ rxcui, name: 'name', tty: 'IN' }] }] } });
  }));
}

afterEach(() => vi.unstubAllGlobals());

describe('resolveUsName with a hidden medicine', () => {
  it('links a shown medicine to its drug', async () => {
    stubRxNorm('111');
    const match = await resolveUsName('shown');
    expect(match?.ingredients[0]).toMatchObject({ drugId: 'shown-drug', generic: 'Shown' });
  });
  it('does not link a hidden medicine', async () => {
    stubRxNorm('222');
    const match = await resolveUsName('hidden');
    expect(match?.ingredients[0]).toMatchObject({ drugId: null, generic: null });
  });
});
