import { describe, expect, it } from 'vitest';
import { formatGoLive, formatGoLiveDrug, goLiveCheck, goLiveCheckDrug } from './lib.mjs';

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

describe('goLiveCheckDrug', () => {
  const countries = (n, extra = []) => [
    ...Array.from({ length: n }, (_, i) => ({ code: `C${i}`, name: `Country ${i}` })),
    ...extra,
  ];
  const medicine = (list, make, over = {}) => ({ id: 'zolpidem', generic: 'Zolpidem', hidden: true, countries: Object.fromEntries(list.map((c, i) => [c.code, make(i, c)]).filter(([, e]) => e)), ...over });
  const run = (d, list, controlledRule = {}) => goLiveCheckDrug({ drug: d, countries: list, controlledRule });

  describe('entries', () => {
    it('passes when every shown country has an entry', () => {
      const list = countries(3);
      const r = run(medicine(list, () => entry()), list);
      expect(find(r, 'entries')).toMatchObject({ pass: true, detail: '3 of 3 shown countries have an entry' });
    });
    it('fails when one is missing', () => {
      const list = countries(3);
      expect(find(run(medicine(list, (i) => (i ? entry() : null)), list), 'entries')).toMatchObject({ pass: false, detail: '2 of 3 shown countries have an entry' });
    });
    it('fails with no shown countries', () => {
      expect(find(run(medicine([], () => entry()), []), 'entries').pass).toBe(false);
    });
  });

  describe('restricted-sourced', () => {
    const list = countries(2);
    it('passes with none', () => {
      expect(find(run(medicine(list, () => entry()), list), 'restricted-sourced')).toMatchObject({ pass: true, detail: '0 of 0 banned or controlled entries have a source' });
    });
    it('passes when each has a source, and counts verified.url', () => {
      const d = medicine(list, (i) => entry(i ? { status: 'BANNED', source: null, verified: { url: 'https://v.example' } } : { status: 'CONTROLLED' }));
      expect(find(run(d, list), 'restricted-sourced')).toMatchObject({ pass: true, detail: '2 of 2 banned or controlled entries have a source' });
    });
    it('fails when one has none or only blank text', () => {
      const d = medicine(list, (i) => entry({ status: 'BANNED', source: i ? '  ' : 'https://s.example' }));
      expect(find(run(d, list), 'restricted-sourced')).toMatchObject({ pass: false, detail: '1 of 2 banned or controlled entries have a source' });
    });
  });

  describe('ruled-90', () => {
    const ruledCount = (ok, n = 20) => {
      const list = countries(n);
      return find(run(medicine(list, (i) => (i < ok ? entry() : entry({ status: 'UNCONFIRMED' }))), list), 'ruled-90');
    };
    it('passes at 18 of 20 and fails at 17 of 20', () => {
      expect(ruledCount(18)).toMatchObject({ pass: true, detail: '18 of 20 shown countries ruled with a source' });
      expect(ruledCount(17).pass).toBe(false);
    });
    it('does not count an entry with no source', () => {
      const list = countries(1);
      expect(find(run(medicine(list, () => entry({ source: null })), list), 'ruled-90').pass).toBe(false);
    });
    it('counts verified.url as a source', () => {
      const list = countries(1);
      expect(find(run(medicine(list, () => entry({ source: null, verified: { url: 'https://v.example' } })), list), 'ruled-90').pass).toBe(true);
    });
    it('fails with no shown countries', () => expect(ruledCount(0, 0).pass).toBe(false));
  });

  it('ignores hidden countries', () => {
    const hiddenOne = { code: 'ID', name: 'Indonesia', hidden: true };
    const list = countries(2, [hiddenOne]);
    const r = run(medicine(list, () => entry()), list);
    expect(find(r, 'entries').detail).toBe('2 of 2 shown countries have an entry');
    expect(r.pass).toBe(true);
    const d = medicine(list, (i, c) => (c.code === 'ID' ? entry({ status: 'BANNED', source: null }) : entry()));
    expect(run(d, list).pass).toBe(true);
  });

  describe('note for CONTROLLED with no carry rule', () => {
    const jp = { code: 'JP', name: 'Japan' };
    const ae = { code: 'AE', name: 'United Arab Emirates' };
    const pt = { code: 'PT', name: 'Portugal' };
    const controlled = (list) => medicine(list, () => entry({ status: 'CONTROLLED' }));
    const ruleOf = (extra = {}) => ({ ...ruledRule, ...extra });
    it('names countries in country order and does not change pass', () => {
      const list = [pt, jp];
      const noted = run(controlled(list), list, { JP: ruleOf({ byDrug: {} }) });
      expect(noted.notes).toEqual(['Controlled with no carry rule for this medicine: Portugal, Japan']);
      const plain = run(controlled(list), list, { PT: ruleOf(), JP: ruleOf({ byDrug: { zolpidem: ruledRule } }) });
      expect(plain.notes).toEqual([]);
      expect(noted.pass).toBe(true);
      expect(plain.pass).toBe(true);
    });
    it('notes a country with no rule', () => {
      expect(run(controlled([pt]), [pt], {}).notes).toEqual(['Controlled with no carry rule for this medicine: Portugal']);
    });
    it('notes Japan CONTROLLED without a byDrug rule, and not with one', () => {
      expect(run(controlled([jp]), [jp], { JP: ruleOf() }).notes).toHaveLength(1);
      expect(run(controlled([jp]), [jp], { JP: ruleOf({ byDrug: { other: ruledRule } }) }).notes).toHaveLength(1);
      expect(run(controlled([jp]), [jp], { JP: ruleOf({ byDrug: { zolpidem: ruledRule } }) }).notes).toEqual([]);
    });
    it('does not note the UAE on its general rule', () => {
      expect(run(controlled([ae]), [ae], { AE: ruleOf({ byDrug: {} }) }).notes).toEqual([]);
    });
    it('has no note for a status that is not CONTROLLED, or a hidden country', () => {
      expect(run(medicine([pt], () => entry()), [pt], {}).notes).toEqual([]);
      const hid = { ...pt, hidden: true };
      expect(run(controlled([hid]), [hid], {}).notes).toEqual([]);
    });
  });

  describe('formatGoLiveDrug', () => {
    it('prints a failing hidden medicine', () => {
      const list = countries(2);
      const d = medicine(list, () => null);
      expect(formatGoLiveDrug(d, run(d, list))).toBe([
        'Go-live check: Zolpidem (zolpidem), hidden',
        '  FAIL  Entries: 0 of 2 shown countries have an entry',
        '  PASS  Banned and controlled sourced: 0 of 0 banned or controlled entries have a source',
        '  FAIL  90% ruled: 0 of 2 shown countries ruled with a source',
        'Not ready: 2 of 3 criteria fail.',
      ].join('\n'));
    });
    it('prints a pass for a shown medicine, with a note', () => {
      const pt = { code: 'PT', name: 'Portugal' };
      const d = medicine([pt], () => entry({ status: 'CONTROLLED' }), { hidden: undefined });
      const out = formatGoLiveDrug(d, run(d, [pt]));
      expect(out.split('\n')[0]).toBe('Go-live check: Zolpidem (zolpidem)');
      expect(out).toContain('  NOTE  Controlled with no carry rule for this medicine: Portugal');
      expect(out.endsWith('Ready to show: remove hidden from this medicine in src/data/drugs.json.')).toBe(true);
    });
  });
});
