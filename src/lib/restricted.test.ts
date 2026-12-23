import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { COUNTRIES, DRUGS, type Country } from '@/data';
import drugsJson from '@/data/drugs.json';
import type { Drug } from '@/data/types';
import { restrictedRows } from './restricted';

const rows = restrictedRows(DRUGS, COUNTRIES);

describe('restrictedRows', () => {
  it('matches drugs.json, for shown medicines and countries only', () => {
    const shown = new Set<string>(COUNTRIES.map((c) => c.code));
    const pairs = (status: string) =>
      (drugsJson as unknown as Drug[])
        .filter((d) => !d.hidden)
        .flatMap((d) => Object.entries(d.countries).filter(([c, e]) => shown.has(c) && e.status === status).map(([c]) => `${d.id} ${c}`))
        .sort();
    const got = (key: 'banned' | 'controlled') => rows.flatMap((r) => r[key].map((c) => `${r.drug.id} ${c.code}`)).sort();
    expect(got('banned')).toEqual(pairs('BANNED'));
    expect(got('controlled')).toEqual(pairs('CONTROLLED'));
    expect(rows.some((r) => r.drug.hidden)).toBe(false);
  });

  it('lists the most widely restricted first and leaves out medicines restricted nowhere', () => {
    const counts = rows.map((r) => r.banned.length + r.controlled.length);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(counts.at(-1)).toBeGreaterThan(0);
  });

  it('names countries where the status is unknown, so a missing country is not read as fine', () => {
    const drug = { id: 'd', generic: 'Foo', countries: { XA: { status: 'BANNED' }, XB: { status: 'UNCONFIRMED' }, XC: { status: 'RX' } } } as unknown as Drug;
    const at = ['XA', 'XB', 'XC'].map((code) => ({ code, name: code }) as unknown as Country);
    expect(restrictedRows([drug], at)[0]).toMatchObject({ banned: [{ code: 'XA' }], controlled: [], unknown: [{ code: 'XB' }] });
  });

  it('is in the sitemap', () => {
    expect(sitemap().some((e) => e.url.endsWith('/banned-or-controlled'))).toBe(true);
  });
});
