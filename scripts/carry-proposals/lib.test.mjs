import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { localToday, parseSheet, toCsv } from '../proposals/lib.mjs';
import { CARRY_COLUMNS, applyCarryProposals, formatCarryReport, isIsoDate, serializeDefaults } from './lib.mjs';

const CODES = ['MX', 'GB', 'KR', 'JP'];
const TODAY = '2026-12-20';
const blank = Object.fromEntries(CARRY_COLUMNS.map((c) => [c, '']));
const good = (over = {}) => ({
  ...blank, country: 'MX', rule: 'rx', text: 'You may bring it.', verdict: 'limit', maxDays: '90', applyDaysBefore: '14',
  coversUnregistered: 'yes', source: 'https://example.gov/rule', checkedAt: '2026-12-15', decision: 'approve', ...over,
});
const run = (rows, defaults = {}) => applyCarryProposals({ rows, defaults, codes: CODES, today: TODAY });

describe('applyCarryProposals', () => {
  it('writes the WRITE_ORDER fields, typed, with empty cells left out', () => {
    const { defaults } = run([good()]);
    expect(defaults.MX.rx).toEqual({
      text: 'You may bring it.', verdict: 'limit', maxDays: 90, applyDaysBefore: 14, coversUnregistered: true,
      source: 'https://example.gov/rule', checkedAt: '2026-12-15', reviewed: TODAY,
    });
    const sparse = run([good({ verdict: '', maxDays: '', applyDaysBefore: '', coversUnregistered: '' })]).defaults.MX.rx;
    expect(Object.keys(sparse)).toEqual(['text', 'source', 'checkedAt', 'reviewed']);
  });

  it('treats edit like approve, and trims and normalises case', () => {
    const { defaults, report } = run([good({ decision: ' Edit ', country: 'mx', rule: 'RX', coversUnregistered: 'No' })]);
    expect(report.applied).toHaveLength(1);
    expect(defaults.MX.rx.coversUnregistered).toBe(false);
  });

  it('keeps the other rule of the same country', () => {
    const { defaults } = run([good()], { MX: { otc: { text: 'x', source: 'https://a.example', checkedAt: '2026-01-01' } } });
    expect(defaults.MX.otc.text).toBe('x');
    expect(defaults.MX.rx.text).toBe('You may bring it.');
  });

  it('reports changes against the old rule', () => {
    const old = { text: 'Old.', source: 'https://a.example', checkedAt: '2026-01-01' };
    const { report } = run([good({ maxDays: '' })], { MX: { rx: old } });
    expect(report.applied[0].changes.text).toEqual(['Old.', 'You may bring it.']);
    expect(report.applied[0].changes.verdict).toEqual([undefined, 'limit']);
  });

  it('skips reject and empty decisions', () => {
    const { report } = run([good({ decision: 'reject' }), good({ decision: '' })]);
    expect(report.skipped.map((s) => s.reason)).toEqual(['rejected', 'no decision']);
  });

  it('uses the reviewed cell when set', () => {
    expect(run([good({ reviewed: '2026-12-01' })]).defaults.MX.rx.reviewed).toBe('2026-12-01');
  });

  const refusal = (over, reason) =>
    it(`refuses: ${reason}`, () => {
      const { report, defaults } = run([good(over), good({ country: 'GB' })]);
      expect(report.refused).toHaveLength(1);
      expect(report.refused[0].reason).toBe(reason);
      expect(report.refused[0].row).toBe(1);
      expect(report.applied).toHaveLength(1);
      expect(defaults.MX).toBeUndefined();
    });
  refusal({ decision: 'maybe' }, 'decision must be approve, edit or reject, not "maybe"');
  refusal({ country: 'ZZ' }, 'unknown country "ZZ"');
  refusal({ rule: 'both' }, 'rule must be rx, otc or controlled, not "both"');
  refusal({ text: '' }, 'needs text: fill in the text column');
  refusal({ source: '' }, 'needs a source: fill in the source column');
  refusal({ source: 'http://example.gov' }, 'source must be an https URL');
  refusal({ source: 'not a url' }, 'source must be an https URL');
  refusal({ verdict: 'maybe' }, '"maybe" is not a valid verdict (allowed, limit, document, permit, banned)');
  refusal({ maxDays: '0' }, 'maxDays must be a positive whole number');
  refusal({ applyDaysBefore: '1.5' }, 'applyDaysBefore must be a positive whole number');
  refusal({ coversUnregistered: 'maybe' }, 'coversUnregistered must be yes or no');
  refusal({ checkedAt: '' }, 'checkedAt date missing');
  refusal({ checkedAt: '2026-13-01' }, 'checkedAt must be YYYY-MM-DD');
  refusal({ reviewed: '15/12/2026' }, 'reviewed must be YYYY-MM-DD');

  it('refuses the second marked row for the same country and rule, and applies the first', () => {
    const { report, defaults } = run([good(), good({ text: 'Other.' })]);
    expect(report.applied).toHaveLength(1);
    expect(report.refused[0]).toMatchObject({ row: 2, reason: 'duplicate row for MX rx' });
    expect(defaults.MX.rx.text).toBe('You may bring it.');
  });

  it('does not count unmarked rows towards a duplicate', () => {
    const { report } = run([good({ decision: '' }), good()]);
    expect(report.applied).toHaveLength(1);
    expect(report.refused).toHaveLength(0);
  });

  it('lists a controlled row by hand and writes nothing, even with bad cells', () => {
    const { report, defaults } = run([good({ rule: 'controlled', text: '', checkedAt: 'bad' })]);
    expect(report.manual).toEqual([{ row: 1, id: 'MX controlled' }]);
    expect(report.refused).toHaveLength(0);
    expect(defaults).toEqual({});
  });

  it('does not mutate its input', () => {
    const input = { MX: { otc: { text: 'x', source: 'https://a.example', checkedAt: '2026-01-01' } } };
    const copy = structuredClone(input);
    run([good()], input);
    expect(input).toEqual(copy);
  });
});

describe('formatCarryReport', () => {
  it('prints each kind of row and the summary', () => {
    const { report } = run([good(), good({ decision: '' , country: 'GB' }), good({ country: 'ZZ' }), good({ country: 'KR', rule: 'controlled' })]);
    const out = formatCarryReport(report, { write: false });
    expect(out).toContain('would apply MX rx:');
    expect(out).toContain('skipped   GB rx: no decision');
    expect(out).toContain('refused   ZZ rx: unknown country "ZZ"');
    expect(out).toContain('by hand   KR controlled: enter by hand in CONTROLLED_RULE');
    expect(out.split('\n').at(-1)).toBe('Would apply 1 · skipped 1 · refused 1 · by hand 1');
    expect(formatCarryReport(report, { write: true })).toContain('applied   MX rx:');
  });
});

describe('serializeDefaults', () => {
  it('orders countries, rules and keys deterministically', () => {
    const rule = { checkedAt: '2026-12-15', source: 'https://a.example', text: 't' };
    const out = serializeDefaults({ MX: { otc: rule, rx: rule }, GB: { rx: rule } });
    expect(out.endsWith('}\n')).toBe(true);
    const parsed = JSON.parse(out);
    expect(Object.keys(parsed)).toEqual(['GB', 'MX']);
    expect(Object.keys(parsed.MX)).toEqual(['rx', 'otc']);
    expect(Object.keys(parsed.MX.rx)).toEqual(['text', 'source', 'checkedAt']);
  });
});

describe('dates', () => {
  it('localToday formats local time', () => expect(localToday(new Date(2026, 0, 5))).toBe('2026-01-05'));
  it('isIsoDate checks the calendar', () => {
    expect(isIsoDate('2026-02-28')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2026-2-3')).toBe(false);
  });
});

describe('CLI', () => {
  const root = process.cwd();
  const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
  const real = path.join(root, 'src/data/carry-defaults.json');

  it('dry run leaves files alone, and --write updates only the temp file', () => {
    const before = sha(real);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carry-proposals-'));
    try {
      const tmpDefaults = path.join(dir, 'carry-defaults.json');
      fs.writeFileSync(tmpDefaults, '{}\n');
      const rows = [
        good(),
        good({ country: 'GB', decision: 'reject' }),
        good({ country: 'KR', decision: '' }),
        good({ country: 'ZZ' }),
        good({ country: 'JP', rule: 'controlled' }),
      ];
      const tmpSheet = path.join(dir, 'sheet.csv');
      fs.writeFileSync(tmpSheet, toCsv(rows, CARRY_COLUMNS));
      const cmd = ['scripts/apply-carry-proposals.mjs', '--defaults', tmpDefaults, '--sheet', tmpSheet];
      const out = execFileSync(process.execPath, cmd, { cwd: root, encoding: 'utf8' });
      expect(out).toContain('would apply MX rx:');
      expect(out).toContain('skipped');
      expect(out).toContain('refused');
      expect(out).toContain('by hand');
      expect(out).toContain('(dry run');
      expect(fs.readFileSync(tmpDefaults, 'utf8')).toBe('{}\n');
      expect(sha(real)).toBe(before);

      const written = execFileSync(process.execPath, [...cmd, '--write'], { cwd: root, encoding: 'utf8' });
      expect(written).toContain('Updated');
      const data = JSON.parse(fs.readFileSync(tmpDefaults, 'utf8'));
      expect(Object.keys(data)).toEqual(['MX']);
      const r = data.MX.rx;
      expect(Object.keys(r).every((k) => ['text', 'verdict', 'maxDays', 'applyDaysBefore', 'coversUnregistered', 'source', 'checkedAt', 'reviewed'].includes(k))).toBe(true);
      expect(r.text).toBeTruthy();
      expect(['allowed', 'limit', 'document', 'permit', 'banned']).toContain(r.verdict);
      expect(Number.isInteger(r.maxDays) && r.maxDays > 0).toBe(true);
      expect(typeof r.coversUnregistered).toBe('boolean');
      expect(r.source.startsWith('https://')).toBe(true);
      expect(isIsoDate(r.checkedAt) && isIsoDate(r.reviewed)).toBe(true);
      expect(sha(real)).toBe(before);
    } finally {
      fs.rmSync(dir, { recursive: true });
    }
  });

  it('exits 1 for a missing sheet, a missing flag value and a sheet missing columns', () => {
    const fail = (args) => {
      try {
        execFileSync(process.execPath, ['scripts/apply-carry-proposals.mjs', ...args], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
        return 0;
      } catch (e) {
        return e.status;
      }
    };
    expect(fail(['--sheet', '/nonexistent/x.csv'])).toBe(1);
    expect(fail(['--sheet'])).toBe(1);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carry-proposals-'));
    try {
      const bad = path.join(dir, 'bad.csv');
      fs.writeFileSync(bad, 'country,rule\r\nMX,rx\r\n');
      expect(fail(['--sheet', bad])).toBe(1);
    } finally {
      fs.rmSync(dir, { recursive: true });
    }
  });
});

describe('the committed sheet', () => {
  const read = (f) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
  const csv = read('research/carry-proposals.csv');
  const rows = parseSheet(csv, CARRY_COLUMNS);
  const brief = [
    'research/country-brief-MX-GB-IE-PT-NL-AU-KR.md',
    'research/country-allowances-US-CA-JP.md',
    'research/country-allowances-DE-FR-ES-IT.md',
    'research/country-allowances-SG-VN-AE.md',
    'research/country-allowances-TR-MA-ET.md',
    'research/carry-rulings-evidence.md',
  ].map(read).join('\n');
  const NEW = ['US', 'CA', 'JP', 'DE', 'FR', 'ES', 'IT', 'SG', 'VN', 'AE', 'TR', 'MA', 'ET'];

  it('has the seven new-rule countries with rx, otc and controlled once each', () => {
    const seven = rows.filter((r) => !NEW.includes(r.country));
    expect(seven).toHaveLength(21);
    expect([...new Set(seven.map((r) => r.country))]).toEqual(['MX', 'GB', 'IE', 'PT', 'NL', 'AU', 'KR']);
    for (const cc of new Set(seven.map((r) => r.country))) {
      expect(seven.filter((r) => r.country === cc).map((r) => r.rule)).toEqual(['rx', 'otc', 'controlled']);
    }
  });

  it('has the 13 live countries with rx and otc once each, and no controlled row', () => {
    const live = rows.filter((r) => NEW.includes(r.country));
    expect(rows).toHaveLength(47);
    expect([...new Set(live.map((r) => r.country))]).toEqual(NEW);
    for (const cc of NEW) {
      expect(live.filter((r) => r.country === cc).map((r) => r.rule)).toEqual(['rx', 'otc']);
    }
  });

  it('uses the pharmacist\'s 30 days for Italy', () => {
    const it = rows.find((r) => r.country === 'IT' && r.rule === 'rx');
    expect(it.maxDays).toBe('30');
  });

  it('uses the pharmacist\'s 3 months for the UAE and keeps the conflict noted', () => {
    const ae = rows.find((r) => r.country === 'AE' && r.rule === 'rx');
    expect(ae.maxDays).toBe('90');
    expect(ae.openPoints).toMatch(/6 months/);
    expect(ae.openPoints).toMatch(/3 months/);
  });

  it('copies quotes and sources from the brief', () => {
    for (const r of rows) {
      if (r.quote) expect(brief, `${r.country} ${r.rule} quote`).toContain(r.quote);
      if (r.source) expect(brief, `${r.country} ${r.rule} source`).toContain(r.source);
    }
  });

  it('rates sources Official or Official, summary, never Secondary', () => {
    for (const r of rows) {
      expect(['', 'Official', 'Official, summary']).toContain(r.rating);
      expect(r.rating).not.toContain('Secondary');
    }
  });

  it('has text only where source, quote and rating are set', () => {
    for (const r of rows) {
      const full = Boolean(r.source && r.quote && r.rating);
      expect(Boolean(r.text), `${r.country} ${r.rule}`).toBe(full);
      expect(r.checkedAt, `${r.country} ${r.rule}`).toMatch(r.source ? /^2026-12-1[56]$/ : /^$/);
    }
  });

  it('leaves the pharmacist columns empty on rows without a ruling', () => {
    for (const r of rows.filter((row) => !row.decision)) {
      for (const f of ['decision', 'reviewed', 'coversUnregistered', 'applyDaysBefore']) expect(r[f]).toBe('');
    }
  });

  it('has clean wording', () => {
    const banned = /actually|specifically|essentially|at all|in practice|go-to|confirmed|the brief|not a guess|correction/i;
    for (const r of rows) {
      expect(r.text).not.toMatch(/[—–]/);
      expect(r.text).not.toMatch(banned);
    }
  });

  it('applies every ruled default and refuses none', () => {
    const codes = [...new Set(rows.map((r) => r.country))];
    const { report } = applyCarryProposals({ rows, defaults: {}, codes, today: TODAY });
    const ruled = rows.filter((r) => r.rule !== 'controlled' && ['approve', 'edit'].includes(r.decision));
    expect(report.applied).toHaveLength(ruled.length);
    expect(report.refused).toHaveLength(0);
  });
});
