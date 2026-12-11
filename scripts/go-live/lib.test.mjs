import { describe, expect, it } from 'vitest';
import { formatGoLive, goLiveCheck } from './lib.mjs';

const ER = { code: 'ID', name: 'Indonesia', kind: 'entry-rules', hidden: true };
const FULL = { code: 'JP', name: 'Japan' };
const ruledRule = { source: 'https://x.example', checkedAt: '2026-12-01' };
const carry = (code) => ({ [code]: { rx: ruledRule, otc: ruledRule } });
const ctrl = (code) => ({ [code]: ruledRule });
const entry = (over = {}) => ({ brand: 'B', status: 'RX', source: 'https://s.example', reviewed: '2026-12-01', ...over });
const drug = (id, code, e, over = {}) => ({ id, countries: e ? { [code]: e } : {}, ...over });
const find = (r, id) => r.criteria.find((c) => c.id === id);

describe('carry-rules', () => {
  const drugs = [drug('a', 'ID', entry())];
  const run = (carryDefaults, controlledRule = {}, ds = drugs) => find(goLiveCheck({ country: ER, drugs: ds, carryDefaults, controlledRule }), 'carry-rules');
  it('passes with ruled rx and otc and no CONTROLLED entries', () => expect(run(carry('ID'))).toMatchObject({ pass: true, detail: 'ruled' }));
  it('fails when rx is missing', () => expect(run({ ID: { otc: ruledRule } })).toMatchObject({ pass: false, detail: 'no ruled Rx default' }));
  it('fails when otc has no checkedAt', () => {
    expect(run({ ID: { rx: ruledRule, otc: { source: 's' } } })).toMatchObject({ pass: false, detail: 'no ruled OTC default' });
  });
  it('lists every missing piece', () => {
    expect(run({}, {}, [drug('a', 'ID', entry({ status: 'CONTROLLED' }))].concat())).toMatchObject({
      detail: 'no ruled Rx default; no ruled OTC default; CONTROLLED entries but no ruled controlled rule',
    });
  });
  it('needs a complete controlled rule when an entry is CONTROLLED', () => {
    const ds = [drug('a', 'ID', entry({ status: 'CONTROLLED' }))];
    expect(run(carry('ID'), {}, ds).pass).toBe(false);
    expect(run(carry('ID'), { ID: { source: 's' } }, ds).pass).toBe(false);
    expect(run(carry('ID'), { ID: { checkedAt: '2026-12-01' } }, ds).pass).toBe(false);
    expect(run(carry('ID'), ctrl('ID'), ds).pass).toBe(true);
  });
  it('ignores a hidden drug when looking for CONTROLLED', () => {
    expect(run(carry('ID'), {}, [drug('a', 'ID', entry()), drug('h', 'ID', entry({ status: 'CONTROLLED' }), { hidden: true })]).pass).toBe(true);
  });
});

describe('entries (entry-rules)', () => {
  const run = (drugs) => find(goLiveCheck({ country: ER, drugs, carryDefaults: carry('ID'), controlledRule: {} }), 'entries');
  it('passes when every medicine is ruled, sourced and reviewed, and ignores hidden drugs', () => {
    const r = run([drug('a', 'ID', entry()), drug('b', 'ID', entry({ status: 'BANNED' })), drug('h', 'ID', null, { hidden: true })]);
    expect(r).toMatchObject({ pass: true, detail: '2 of 2 medicines have a ruled status, a source and a reviewed date' });
  });
  it('fails for a missing entry, UNCONFIRMED, no source, and a bad reviewed date', () => {
    const ok = drug('a', 'ID', entry());
    for (const bad of [
      drug('b', 'ID', null),
      drug('b', 'ID', entry({ status: 'UNCONFIRMED' })),
      drug('b', 'ID', entry({ source: null })),
      drug('b', 'ID', entry({ source: '  ' })),
      drug('b', 'ID', entry({ reviewed: undefined })),
      drug('b', 'ID', entry({ reviewed: '10/12/2026' })),
    ]) expect(run([ok, bad])).toMatchObject({ pass: false, detail: '1 of 2 medicines have a ruled status, a source and a reviewed date' });
  });
  it('takes verified.url as a source', () => {
    expect(run([drug('a', 'ID', entry({ source: null, verified: { url: 'https://v.example' } }))]).pass).toBe(true);
  });
  it('fails with no medicines', () => expect(run([]).pass).toBe(false));
});

describe('restricted-sourced (full)', () => {
  const run = (drugs) => find(goLiveCheck({ country: FULL, drugs, carryDefaults: carry('JP'), controlledRule: ctrl('JP') }), 'restricted-sourced');
  it('passes with none', () => expect(run([drug('a', 'JP', entry())])).toMatchObject({ pass: true, detail: '0 of 0 banned or controlled entries have a source' }));
  it('fails when a BANNED entry has no source', () => {
    expect(run([drug('a', 'JP', entry({ status: 'BANNED', source: null }))])).toMatchObject({ pass: false, detail: '0 of 1 banned or controlled entries have a source' });
    expect(run([drug('a', 'JP', entry({ status: 'CONTROLLED' }))]).pass).toBe(true);
  });
});

describe('ruled-90 (full)', () => {
  const run = (good, total) => {
    const drugs = Array.from({ length: total }, (_, i) => drug(`d${i}`, 'JP', i < good ? entry() : i % 2 ? null : entry({ status: 'UNCONFIRMED' })));
    return find(goLiveCheck({ country: FULL, drugs, carryDefaults: carry('JP'), controlledRule: ctrl('JP') }), 'ruled-90');
  };
  it('passes at 9 of 10', () => expect(run(9, 10)).toMatchObject({ pass: true, detail: '9 of 10 medicines ruled with a source' }));
  it('fails at 8 of 10, counting a missing entry as unruled', () => expect(run(8, 10).pass).toBe(false));
  it('fails with no medicines', () => expect(run(0, 0).pass).toBe(false));
});

describe('goLiveCheck', () => {
  it('gives each kind only its own criteria', () => {
    const ids = (country) => goLiveCheck({ country, drugs: [], carryDefaults: {}, controlledRule: {} }).criteria.map((c) => c.id);
    expect(ids(ER)).toEqual(['carry-rules', 'entries']);
    expect(ids(FULL)).toEqual(['carry-rules', 'restricted-sourced', 'ruled-90']);
  });
  it('passes only when every criterion passes', () => {
    const drugs = [drug('a', 'ID', entry())];
    expect(goLiveCheck({ country: ER, drugs, carryDefaults: carry('ID'), controlledRule: {} }).pass).toBe(true);
    expect(goLiveCheck({ country: ER, drugs, carryDefaults: {}, controlledRule: {} }).pass).toBe(false);
    expect(goLiveCheck({ country: ER, drugs: [drug('a', 'ID', null)], carryDefaults: carry('ID'), controlledRule: {} }).pass).toBe(false);
  });
});

describe('formatGoLive', () => {
  it('formats a failing check', () => {
    const result = goLiveCheck({ country: ER, drugs: [drug('a', 'ID', entry())], carryDefaults: {}, controlledRule: {} });
    expect(formatGoLive(ER, result).split('\n')).toEqual([
      'Go-live check: Indonesia (ID), entry-rules, hidden',
      '  FAIL  Carry rules: no ruled Rx default; no ruled OTC default',
      '  PASS  Entries: 1 of 1 medicines have a ruled status, a source and a reviewed date',
      'Not ready: 1 of 2 criteria fail.',
    ]);
  });
  it('formats a passing check, with a full country header', () => {
    const result = goLiveCheck({ country: ER, drugs: [drug('a', 'ID', entry())], carryDefaults: carry('ID'), controlledRule: {} });
    const lines = formatGoLive(ER, result).split('\n');
    expect(lines.at(-1)).toBe('Ready to show: set hidden: false in src/data/countries.ts.');
    expect(lines[1]).toBe('  PASS  Carry rules: ruled');
    expect(formatGoLive(FULL, { pass: false, criteria: [] }).split('\n')[0]).toBe('Go-live check: Japan (JP), full');
  });
});
