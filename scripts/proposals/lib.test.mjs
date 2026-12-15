import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { STATUS } from '@/data/status';
import { loadDrugs, saveDrugs, serializeDrugs } from '../verify/lib.mjs';
import {
  COLUMNS, NOT_KNOWN, STATUSES, applyProposals, buildBlankRow, buildEntryRulesRow, buildRow, formatReport, hasDiscover, inScope, localToday, markedRows, parseCsv, parseSheet, proposeRows, toCsv,
} from './lib.mjs';

const blank = Object.fromEntries(COLUMNS.map((c) => [c, '']));
const row = (over) => ({ ...blank, ...over });

describe('STATUSES', () => {
  it('matches the app statuses', () => expect(STATUSES).toEqual(Object.keys(STATUS)));
});

describe('csv', () => {
  const rows = [
    row({ drugId: 'a', generic: 'Plain', note: 'with, comma' }),
    row({ drugId: 'b', generic: 'Say "quotes"', note: 'line one\nline two' }),
    row({ drugId: 'c', generic: 'Türkiye ü ñ', brand: 'Sold generic as "…"', note: 'crlf\r\ninside' }),
  ];

  it('round-trips awkward values', () => expect(parseSheet(toCsv(rows))).toEqual(rows));
  it('quotes only where needed', () => {
    const csv = toCsv([row({ drugId: 'a', generic: 'x,y', note: 'say "hi"' }), row({ drugId: 'b', generic: 'plain' })]);
    expect(csv.startsWith(COLUMNS.join(',') + '\r\n')).toBe(true);
    expect(csv).toContain('"x,y"');
    expect(csv).toContain('"say ""hi"""');
    expect(csv).toContain('b,plain,');
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(csv.charCodeAt(0)).not.toBe(0xfeff);
  });
  it('parses LF-only and BOM-prefixed files the same', () => {
    const csv = toCsv(rows.slice(0, 2));
    expect(parseSheet(csv.replace(/\r\n/g, '\n'))).toEqual(parseSheet(csv));
    expect(parseSheet('﻿' + csv)).toEqual(parseSheet(csv));
  });
  it('ignores one trailing empty line', () => {
    expect(parseCsv('a,b\r\n1,2\r\n')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('throws on a missing column', () => {
    expect(() => parseSheet('drugId,generic\r\na,b\r\n')).toThrow(/^Sheet is missing columns: current_brand/);
  });
  it('is deterministic', () => expect(toCsv(rows)).toBe(toCsv(rows)));
});

describe('markedRows', () => {
  const sheet = (over) => toCsv([row({ drugId: 'a' }), row({ drugId: 'b', ...over })]);
  it('is 0 for a blank sheet', () => expect(markedRows(sheet({}))).toBe(0));
  it('counts a decision', () => expect(markedRows(sheet({ decision: 'approve' }))).toBe(1));
  it('counts a note alone', () => expect(markedRows(sheet({ note: 'x' }))).toBe(1));
  it('counts brand, status and reviewed', () => {
    for (const c of ['brand', 'status', 'reviewed']) expect(markedRows(sheet({ [c]: 'x' }))).toBe(1);
  });
  it('treats whitespace-only cells as blank', () => expect(markedRows(sheet({ decision: '  ', note: ' \t' }))).toBe(0));
  it('is not moved by the machine-filled columns', () => {
    expect(markedRows(sheet({ suggested_status: 'RX', current_brand: 'X', local_name: 'y' }))).toBe(0);
  });
  it('works on LF-only and BOM-prefixed text', () => {
    const csv = sheet({ decision: 'reject' });
    expect(markedRows(csv.replace(/\r\n/g, '\n'))).toBe(1);
    expect(markedRows('﻿' + csv)).toBe(1);
  });
  it('throws on an unreadable sheet', () => expect(() => markedRows('a,b\r\n1,2\r\n')).toThrow());
});

const drug = (id, countries, over = {}) => ({ id, generic: id[0].toUpperCase() + id.slice(1), usAlt: null, cls: 'C', atc: 'X01', countries, ...over });
const entry = (over = {}) => ({ brand: 'Old', status: 'UNCONFIRMED', confidence: 'low', note: null, source: null, ...over });

describe('buildRow suggested status', () => {
  const build = (over) => buildRow({ drug: drug('a', {}), code: 'IT', discovered: '2026-12-14', result: { products: [], registryStatus: 'RX', ...over } });
  it('follows the registry unless the adapter withholds it', () => {
    expect(build({}).suggested_status).toBe('RX');
    expect(build({ suggestedStatus: null })).toMatchObject({ registry_status: 'RX', suggested_status: '' });
  });
  it('makes an approve with no status fail when it is withheld', () => {
    const r = { ...build({ suggestedStatus: null }), decision: 'approve', brand: 'X', reviewed: '2026-12-14' };
    const out = applyProposals({ rows: [r], drugs: [drug('a', {})], code: 'IT' });
    expect(out.report.applied).toEqual([]);
    expect(out.report.refused[0].reason).toContain('is not a valid status');
  });
});

describe('inScope', () => {
  it('takes a missing, UNCONFIRMED or low entry', () => {
    expect(inScope(drug('a', {}), 'ES')).toBe(true);
    expect(inScope(drug('a', { ES: entry({ confidence: 'high' , status: 'UNCONFIRMED' }) }), 'ES')).toBe(true);
    expect(inScope(drug('a', { ES: entry({ status: 'RX', confidence: 'low' }) }), 'ES')).toBe(true);
  });
  it('leaves a medium or high confirmed entry out unless all', () => {
    for (const confidence of ['medium', 'high']) {
      const d = drug('a', { ES: entry({ status: 'RX', confidence }) });
      expect(inScope(d, 'ES')).toBe(false);
      expect(inScope(d, 'ES', { all: true })).toBe(true);
    }
  });
  it('takes a hidden drug only with candidates', () => {
    const d = drug('a', {}, { hidden: true });
    expect(inScope(d, 'ES')).toBe(false);
    expect(inScope(d, 'ES', { all: true })).toBe(false);
    expect(inScope(d, 'ES', { candidates: true })).toBe(true);
  });
});

describe('buildRow', () => {
  const result = {
    products: ['Alpha 1', 'Alpha 2', 'Beta', 'C', 'D', 'E', 'F', 'G'].map((name) => ({ name })),
    registryStatus: 'RX', localName: 'ibuprofeno', url: 'https://x.example/1',
  };
  it('fills every column in order', () => {
    const r = buildRow({ drug: drug('ibuprofen', { ES: entry({ brand: 'Nurofen' }) }), code: 'ES', result, discovered: '2026-12-08' });
    expect(Object.keys(r)).toEqual(COLUMNS);
    expect(r).toMatchObject({ drugId: 'ibuprofen', current_brand: 'Nurofen', current_status: 'UNCONFIRMED', current_confidence: 'low', local_name: 'ibuprofeno', source_url: 'https://x.example/1', discovered: '2026-12-08' });
    expect(r.suggested_status).toBe(r.registry_status);
    expect(r.registry_status).toBe('RX');
    const names = r.candidate_brands.split('; ');
    expect(names.length).toBeLessThanOrEqual(6);
    expect(names[0]).toBe('ALPHA');
    for (const c of ['decision', 'brand', 'status', 'note', 'reviewed']) expect(r[c]).toBe('');
  });
  it('gives blanks for nulls and a missing entry', () => {
    const r = buildRow({ drug: drug('a', {}), code: 'ES', result: { products: [], registryStatus: null, url: null }, discovered: 'd' });
    expect(r).toMatchObject({ current_brand: '', current_status: '', current_confidence: '', registry_status: '', suggested_status: '', local_name: '', source_url: '', candidate_brands: '' });
  });
});

describe('proposeRows', () => {
  const fixed = {
    zinc: { products: [{ name: 'Zed' }], registryStatus: 'RX', localName: 'zinc', url: 'u1' },
    alpha: { products: [], registryStatus: null, url: 'u2', note: 'nothing found' },
    mid: { products: [{ name: 'Mid' }], registryStatus: 'OTC', url: 'u3' },
  };
  const adapter = { registry: { name: 'Stub' }, discover: async ({ drug: d }) => fixed[d.id] };
  const drugs = [drug('zinc', {}), drug('alpha', {}), drug('mid', { ES: entry({ status: 'OTC', confidence: 'high' }) })];
  const run = (extra = {}) => proposeRows({ adapter, drugs, code: 'ES', today: '2026-12-08', ...extra });

  it('sorts rows by drugId and is byte-identical across runs', async () => {
    const a = await run();
    expect(a.rows.map((r) => r.drugId)).toEqual(['alpha', 'zinc']);
    expect(toCsv((await run()).rows)).toBe(toCsv(a.rows));
  });
  it('sorts with plain comparison', async () => {
    const out = await proposeRows({ adapter: { discover: async () => ({ products: [], registryStatus: null, url: '' }) }, drugs: [drug('b', {}), drug('B', {}), drug('a', {})], code: 'ES', today: 't' });
    expect(out.rows.map((r) => r.drugId)).toEqual(['B', 'a', 'b']);
  });
  it('passes a result note on and still writes the row', async () => {
    const out = await run();
    expect(out.notes).toEqual([{ drugId: 'alpha', note: 'nothing found' }]);
    expect(out.rows.some((r) => r.drugId === 'alpha')).toBe(true);
  });
  it('limits to one drug, and flags one out of scope', async () => {
    expect((await run({ drugId: 'zinc' })).rows.map((r) => r.drugId)).toEqual(['zinc']);
    expect(await run({ drugId: 'mid' })).toMatchObject({ rows: [], outOfScope: true });
    expect((await run({ drugId: 'mid', all: true })).rows).toHaveLength(1);
  });
  it('reports hasDiscover', () => {
    expect(hasDiscover(adapter)).toBe(true);
    expect(hasDiscover({ registry: {} })).toBe(false);
  });
});

describe('applyProposals', () => {
  const base = () => [
    drug('alpha', {
      ES: entry({ brand: 'Old A', status: 'RX', note: 'keep me', verified: { registry: 'R', id: '1', url: 'u', checked: '2026-01-01', checks: [] }, pharmacistNote: 'pn' }),
      IT: entry({ brand: 'It brand' }),
    }),
    drug('beta', { ES: entry({ brand: 'Old B', status: 'UNCONFIRMED' }) }),
    drug('gamma', {}),
    drug('delta', { ES: entry() }),
  ];
  const sheetRow = (id, over = {}) => {
    const d = base().find((x) => x.id === id);
    const e = d?.countries.ES;
    return row({ drugId: id, current_brand: e?.brand ?? '', current_status: e?.status ?? '', suggested_status: 'PHARMACY', source_url: 'https://src.example/1', decision: 'approve', brand: 'New', reviewed: '2026-12-08', ...over });
  };
  const apply = (rows, drugs = base()) => applyProposals({ rows, drugs, code: 'ES' });

  it('approves with the suggested status, source, medium confidence and reviewed', () => {
    const { drugs, report } = apply([sheetRow('beta', { local_name: 'beta-es' })]);
    expect(report.applied).toHaveLength(1);
    expect(drugs.find((d) => d.id === 'beta').countries.ES).toEqual({
      brand: 'New', status: 'PHARMACY', confidence: 'medium', note: null, source: 'https://src.example/1', localName: 'beta-es', reviewed: '2026-12-08',
    });
  });
  it('takes the sheet status over the suggestion, and the sheet note over the current one', () => {
    const { drugs } = apply([sheetRow('alpha', { status: 'otc', note: 'new note' })]);
    expect(drugs[0].countries.ES).toMatchObject({ status: 'OTC', note: 'new note' });
  });
  it('keeps high confidence and raises anything lower to medium', () => {
    const drugs = base();
    drugs[0].countries.ES.confidence = 'high';
    expect(apply([sheetRow('alpha')], drugs).drugs[0].countries.ES.confidence).toBe('high');
    expect(apply([sheetRow('beta')]).drugs.find((d) => d.id === 'beta').countries.ES.confidence).toBe('medium');
  });
  it('keeps the current note when the sheet has none', () => {
    expect(apply([sheetRow('alpha')]).drugs[0].countries.ES.note).toBe('keep me');
  });
  it('creates an entry for a drug with none, in the usual key order', () => {
    const { drugs, report } = apply([sheetRow('gamma', { local_name: 'g' })]);
    expect(report.applied).toHaveLength(1);
    expect(Object.keys(drugs[2].countries.ES)).toEqual(['brand', 'status', 'confidence', 'note', 'source', 'localName', 'reviewed']);
  });
  it('applies an edit with both fields and refuses one without', () => {
    expect(apply([sheetRow('beta', { decision: 'edit', status: 'rx' })]).report.applied).toHaveLength(1);
    expect(apply([sheetRow('beta', { decision: 'edit', brand: '', status: 'RX' })]).report.refused[0].reason).toBe('edit needs both brand and status');
    expect(apply([sheetRow('beta', { decision: 'edit' })]).report.refused[0].reason).toBe('edit needs both brand and status');
  });
  it('skips reject and an empty decision', () => {
    const { report } = apply([sheetRow('beta', { decision: 'reject' }), sheetRow('alpha', { decision: '' })]);
    expect(report.skipped).toEqual([
      { row: 1, drugId: 'beta', reason: 'rejected' }, { row: 2, drugId: 'alpha', reason: 'no decision' },
    ]);
  });
  it('refuses with a reason for each fault', () => {
    const reasons = (r) => apply([r]).report.refused[0]?.reason;
    expect(reasons(sheetRow('beta', { suggested_status: 'NO_RX' }))).toMatch(/^"NO_RX" is not a valid status \(OTC, RX,/);
    expect(reasons(sheetRow('beta', { suggested_status: '' }))).toMatch(/^"" is not a valid status/);
    expect(reasons(sheetRow('beta', { brand: '' }))).toBe('approve needs a brand: fill in the brand column');
    expect(reasons(sheetRow('beta', { current_brand: 'Other' }))).toBe('sheet is stale: drugs.json now has brand "Old B" and status UNCONFIRMED');
    expect(reasons(sheetRow('beta', { current_status: 'RX' }))).toMatch(/^sheet is stale/);
    expect(reasons(sheetRow('gamma', { current_brand: 'x' }))).toBe('sheet is stale: drugs.json now has brand "" and status ');
    expect(reasons(sheetRow('nope'))).toBe('unknown drug id "nope"');
    expect(reasons(sheetRow('beta', { reviewed: '08/12/2026' }))).toBe('reviewed must be YYYY-MM-DD');
    expect(reasons(sheetRow('beta', { decision: 'maybe' }))).toBe('decision must be approve, edit or reject, not "maybe"');
  });
  it('fills a blank reviewed date with today and keeps a typed one', () => {
    const blank = applyProposals({ rows: [sheetRow('beta', { reviewed: '' })], drugs: base(), code: 'ES', today: '2026-12-15' });
    expect(blank.report.refused).toEqual([]);
    expect(blank.drugs.find((d) => d.id === 'beta').countries.ES.reviewed).toBe('2026-12-15');
    const typed = applyProposals({ rows: [sheetRow('beta')], drugs: base(), code: 'ES', today: '2026-12-15' });
    expect(typed.drugs.find((d) => d.id === 'beta').countries.ES.reviewed).toBe('2026-12-08');
  });
  it('gives today as a local YYYY-MM-DD date', () => {
    expect(localToday(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
  it('refuses a duplicate row and still applies later rows', () => {
    const { report } = apply([sheetRow('beta'), sheetRow('beta'), sheetRow('nope'), sheetRow('alpha')]);
    expect(report.applied.map((a) => a.drugId)).toEqual(['beta', 'alpha']);
    expect(report.refused.map((r) => r.reason)).toEqual(['duplicate row for beta', 'unknown drug id "nope"']);
  });
  it('trims cells', () => {
    expect(apply([sheetRow('beta', { decision: ' Approve ', brand: ' New ', reviewed: ' 2026-12-08 ' })]).drugs[1].countries.ES.brand).toBe('New');
  });
  it('leaves verified, pharmacistNote, other countries and drug fields alone', () => {
    const before = base();
    const { drugs } = apply([sheetRow('alpha')]);
    expect(drugs[0].countries.ES.verified).toEqual(before[0].countries.ES.verified);
    expect(drugs[0].countries.ES.pharmacistNote).toBe('pn');
    expect(drugs[0].countries.IT).toEqual(before[0].countries.IT);
    expect({ ...drugs[0], countries: null }).toEqual({ ...before[0], countries: null });
    expect(drugs.slice(1).map((d) => d.countries.ES)).toEqual(before.slice(1).map((d) => d.countries.ES));
  });
  it('does not mutate the input', () => {
    const input = base();
    apply([sheetRow('alpha'), sheetRow('gamma')], input);
    expect(input).toEqual(base());
  });
  it('records changed fields only', () => {
    const { report } = apply([sheetRow('beta')]);
    expect(report.applied[0].changes.brand).toEqual(['Old B', 'New']);
    expect(report.applied[0].changes.status).toEqual(['UNCONFIRMED', 'PHARMACY']);
    expect(report.applied[0].changes.confidence).toEqual(['low', 'medium']);
    expect(report.applied[0].changes).not.toHaveProperty('note');
  });
  it('formats the report', () => {
    const { report } = apply([sheetRow('beta'), sheetRow('alpha', { decision: 'reject' }), sheetRow('nope')]);
    const dry = formatReport(report, { write: false });
    expect(dry).toContain('  would apply beta: brand "Old B" → "New", status UNCONFIRMED → PHARMACY, confidence low → medium');
    expect(dry).toContain('  skipped   alpha: rejected');
    expect(dry).toContain('  refused   nope: unknown drug id "nope"');
    expect(dry.endsWith('Would apply 1 · skipped 1 · refused 1')).toBe(true);
    expect(formatReport(report, { write: true })).toContain('  applied   beta:');
    expect(formatReport(report, { write: true }).endsWith('Applied 1 · skipped 1 · refused 1')).toBe(true);
  });
  it('leaves the file alone until saved, then writes only the allowed fields', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proposals-'));
    const file = path.join(dir, 'drugs.json');
    fs.writeFileSync(file, serializeDrugs(base()));
    const bytes = fs.readFileSync(file);
    const loaded = loadDrugs(file);
    const { drugs: next } = apply([sheetRow('alpha'), sheetRow('beta', { decision: 'edit', status: 'RX' })], loaded);
    expect(fs.readFileSync(file).equals(bytes)).toBe(true);
    saveDrugs(next, file);
    expect(fs.readFileSync(file, 'utf8')).toBe(serializeDrugs(next));
    const after = loadDrugs(file);
    const was = base();
    const allowed = new Set(['brand', 'status', 'source', 'note', 'confidence', 'reviewed', 'localName']);
    for (const [i, d] of after.entries()) {
      expect(d.countries.IT).toEqual(was[i].countries.IT);
      for (const k of Object.keys(d.countries.ES ?? {})) {
        if (!allowed.has(k)) expect(d.countries.ES[k]).toEqual(was[i].countries.ES[k]);
      }
    }
    expect(after[2]).toEqual(was[2]);
    expect(after[3]).toEqual(was[3]);
    fs.rmSync(dir, { recursive: true });
  });
});

describe('entry-rules sheets', () => {
  const er = (id, countries = {}, over = {}) => drug(id, countries, over);
  const drugs = [er('zinc'), er('alpha'), er('mid', { ID: entry({ status: 'OTC', confidence: 'low' }) }), er('conf', { ID: entry() })];

  it('buildEntryRulesRow blanks the registry columns and prefills brand', () => {
    const r = buildEntryRulesRow({ drug: er('a', { ID: entry({ brand: 'Cur', status: 'RX', confidence: 'medium' }) }), code: 'ID', discovered: '2026-12-10' });
    expect(Object.keys(r)).toEqual(COLUMNS);
    expect(r.brand).toBe('Not known');
    expect(NOT_KNOWN).toBe('Not known');
    for (const c of ['candidate_brands', 'registry_status', 'suggested_status', 'local_name', 'source_url', 'decision', 'status', 'note', 'reviewed']) expect(r[c]).toBe('');
    expect(r).toMatchObject({ drugId: 'a', current_brand: 'Cur', current_status: 'RX', current_confidence: 'medium', discovered: '2026-12-10' });
  });

  it('inScope with entryRules ignores low confidence', () => {
    const opts = { entryRules: true };
    expect(inScope(er('a', {}), 'ID', opts)).toBe(true);
    expect(inScope(er('a', { ID: entry() }), 'ID', opts)).toBe(true);
    expect(inScope(er('a', { ID: entry({ status: 'RX', confidence: 'low' }) }), 'ID', opts)).toBe(false);
    expect(inScope(er('a', { ID: entry({ status: 'RX', confidence: 'low' }) }), 'ID', { ...opts, all: true })).toBe(true);
    expect(inScope(er('a', {}, { hidden: true }), 'ID', opts)).toBe(false);
    expect(inScope(er('a', {}, { hidden: true }), 'ID', { ...opts, candidates: true })).toBe(true);
  });

  it('proposeRows never calls discover, sorts, and is byte-identical', async () => {
    const discover = vi.fn();
    const run = (adapter) => proposeRows({ adapter, drugs, code: 'ID', today: '2026-12-10', entryRules: true });
    const a = await run(null);
    const b = await run({ discover });
    expect(discover).not.toHaveBeenCalled();
    expect(a.rows.map((r) => r.drugId)).toEqual(['alpha', 'conf', 'zinc']);
    expect(a.rows.every((r) => r.brand === 'Not known')).toBe(true);
    expect(a.notes).toEqual([]);
    expect(toCsv(a.rows)).toBe(toCsv(b.rows));
    expect(toCsv((await run(null)).rows)).toBe(toCsv(a.rows));
  });
  it('proposeRows flags a drugId out of scope', async () => {
    expect(await proposeRows({ adapter: null, drugs, code: 'ID', drugId: 'mid', today: 't', entryRules: true })).toMatchObject({ rows: [], outOfScope: true });
  });

  describe('markedRows with entryRules', () => {
    const fresh = toCsv(drugs.map((d) => buildEntryRulesRow({ drug: d, code: 'ID', discovered: 'd' })));
    const sheet = (over) => toCsv([buildEntryRulesRow({ drug: er('a'), code: 'ID', discovered: 'd' }), { ...buildEntryRulesRow({ drug: er('b'), code: 'ID', discovered: 'd' }), ...over }]);
    it('does not count the prefilled brand', () => {
      expect(markedRows(fresh, { entryRules: true })).toBe(0);
      expect(markedRows(fresh)).toBeGreaterThan(0);
    });
    it('counts another brand and every other mark column', () => {
      expect(markedRows(sheet({ brand: 'Panadol' }), { entryRules: true })).toBe(1);
      for (const c of ['decision', 'status', 'note', 'reviewed']) expect(markedRows(sheet({ [c]: 'x' }), { entryRules: true })).toBe(1);
    });
    it('trims the cell, and matches the case exactly', () => {
      expect(markedRows(sheet({ brand: ' Not known ' }), { entryRules: true })).toBe(0);
      expect(markedRows(sheet({ brand: 'not known' }), { entryRules: true })).toBe(1);
    });
  });

  it('applyProposals writes an entry-rules ruling for a drug with no entry', () => {
    const base = [er('alpha')];
    const r = { ...buildEntryRulesRow({ drug: base[0], code: 'ID', discovered: 'd' }), decision: 'approve', status: 'BANNED', source_url: 'https://src.example/law', reviewed: '2026-12-10' };
    const { drugs: out, report } = applyProposals({ rows: [r], drugs: base, code: 'ID' });
    expect(report.applied).toHaveLength(1);
    expect(out[0].countries.ID).toEqual({
      brand: 'Not known', status: 'BANNED', confidence: 'medium', note: null, source: 'https://src.example/law', reviewed: '2026-12-10',
    });
  });
  it('applyProposals refuses an approve with no status', () => {
    const base = [er('alpha')];
    const r = { ...buildEntryRulesRow({ drug: base[0], code: 'ID', discovered: 'd' }), decision: 'approve', reviewed: '2026-12-10' };
    expect(applyProposals({ rows: [r], drugs: base, code: 'ID' }).report.refused[0].reason).toContain('"" is not a valid status');
  });

  it('CLI dry run on a fixture sheet changes nothing', () => {
    const root = process.cwd();
    const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
    const real = path.join(root, 'src/data/drugs.json');
    const before = sha(real);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'entry-rules-'));
    try {
      const tmpDrugs = path.join(dir, 'drugs.json');
      fs.copyFileSync(real, tmpDrugs);
      const bytes = fs.readFileSync(tmpDrugs);
      const [d1, d2] = loadDrugs(tmpDrugs).filter((d) => !d.hidden);
      const rows = [
        { ...buildEntryRulesRow({ drug: d1, code: 'ID', discovered: 'd' }), decision: 'approve', status: 'BANNED', source_url: 'https://src.example/law', reviewed: '2026-12-10' },
        { ...buildEntryRulesRow({ drug: d2, code: 'ID', discovered: 'd' }), decision: 'reject' },
      ];
      const tmpSheet = path.join(dir, 'ID.csv');
      fs.writeFileSync(tmpSheet, toCsv(rows));
      const out = execFileSync(process.execPath, ['scripts/apply-proposals.mjs', 'ID', '--drugs', tmpDrugs, '--sheet', tmpSheet], { cwd: root, encoding: 'utf8' });
      expect(out).toContain(`would apply ${d1.id}:`);
      expect(out).toMatch(/source \(none\) → "https:\/\//);
      expect(out).toContain(`skipped   ${d2.id}: rejected`);
      expect(out).toContain('(dry run');
      expect(fs.readFileSync(tmpDrugs).equals(bytes)).toBe(true);
      expect(sha(real)).toBe(before);
    } finally {
      fs.rmSync(dir, { recursive: true });
    }
  });
});

describe('new hidden medicines (newOnly and blank)', () => {
  const hid = (id, countries = {}) => drug(id, countries, { hidden: true });
  const drugs = [hid('zinc'), drug('shown', {}), hid('alpha', { ES: entry({ status: 'RX', confidence: 'high' }) })];

  it('inScope newOnly takes hidden drugs only, with all and entryRules too', () => {
    for (const extra of [{}, { all: true }, { entryRules: true }, { candidates: true }]) {
      expect(inScope(hid('a'), 'ES', { newOnly: true, ...extra })).toBe(true);
      expect(inScope(drug('a', {}), 'ES', { newOnly: true, ...extra })).toBe(false);
    }
    expect(inScope(hid('a', { ES: entry({ status: 'RX', confidence: 'high' }) }), 'ES', { newOnly: true })).toBe(true);
  });

  it('buildBlankRow has every column, and brand and the registry and pharmacist columns are empty', () => {
    const r = buildBlankRow({ drug: hid('a', { ES: entry({ brand: 'Cur', status: 'RX', confidence: 'medium' }) }), code: 'ES', discovered: '2026-12-10' });
    expect(Object.keys(r)).toEqual(COLUMNS);
    for (const c of ['candidate_brands', 'registry_status', 'suggested_status', 'local_name', 'source_url', 'decision', 'brand', 'status', 'note', 'reviewed']) expect(r[c]).toBe('');
    expect(r).toMatchObject({ drugId: 'a', current_brand: 'Cur', current_status: 'RX', current_confidence: 'medium', discovered: '2026-12-10' });
  });

  it('proposeRows with blank never touches the adapter, sorts, and is byte-identical', async () => {
    const discover = vi.fn();
    const open = vi.fn();
    const run = (adapter) => proposeRows({ adapter, drugs, code: 'JP', today: '2026-12-10', newOnly: true, blank: true });
    const a = await run(null);
    const b = await run({ discover, open });
    expect(discover).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(a.rows.map((r) => r.drugId)).toEqual(['alpha', 'zinc']);
    expect(a.rows.every((r) => r.brand === '')).toBe(true);
    expect(toCsv(a.rows)).toBe(toCsv(b.rows));
  });
  it('with entryRules and blank, entryRules wins', async () => {
    const run = (blank) => proposeRows({ adapter: null, drugs, code: 'ID', today: 't', newOnly: true, entryRules: true, blank });
    expect(toCsv((await run(true)).rows)).toBe(toCsv((await run(false)).rows));
  });
  it('blank without newOnly keeps the full-country scope', async () => {
    const out = await proposeRows({ adapter: null, drugs, code: 'JP', today: 't', blank: true });
    expect(out.rows.map((r) => r.drugId)).toEqual(['shown']);
  });
  it('a shown drugId is out of scope with newOnly', async () => {
    expect(await proposeRows({ adapter: null, drugs, code: 'JP', drugId: 'shown', today: 't', newOnly: true, blank: true })).toMatchObject({ rows: [], outOfScope: true });
  });
});

describe('markedRows and source_url', () => {
  const blankRow = (id, over = {}) => ({ ...buildBlankRow({ drug: drug(id, {}), code: 'JP', discovered: 'd' }), ...over });
  const erRow = (id, over = {}) => ({ ...buildEntryRulesRow({ drug: drug(id, {}), code: 'ID', discovered: 'd' }), ...over });
  it('counts a source_url alone in a blank sheet', () => {
    expect(markedRows(toCsv([blankRow('a'), blankRow('b', { source_url: 'https://x.example' })]))).toBe(1);
    expect(markedRows(toCsv([blankRow('a'), blankRow('b', { source_url: '   ' })]))).toBe(0);
  });
  it('counts a source_url alone in an entry-rules sheet', () => {
    expect(markedRows(toCsv([erRow('a'), erRow('b', { source_url: 'https://x.example' })]), { entryRules: true })).toBe(1);
  });
  it('does not count source_url in a registry sheet, even beside a row that found nothing', () => {
    const found = { registry_status: 'RX', candidate_brands: 'Brand', source_url: 'https://reg.example' };
    expect(markedRows(toCsv([blankRow('a', found), blankRow('b', { source_url: 'https://reg.example' })]))).toBe(0);
    expect(markedRows(toCsv([blankRow('a', found), blankRow('b')]))).toBe(0);
  });
  it('counts a decision in a registry sheet', () => {
    const found = { registry_status: 'RX', candidate_brands: 'Brand', source_url: 'https://reg.example' };
    expect(markedRows(toCsv([blankRow('a', { ...found, decision: 'approve' }), blankRow('b', found)]))).toBe(1);
  });
  it('counts a source_url when every registry cell is empty', () => {
    expect(markedRows(toCsv([blankRow('a', { source_url: 'https://x.example' })]))).toBe(1);
  });
});

describe('applyProposals source for BANNED and CONTROLLED', () => {
  const base = () => [drug('a', {}, { hidden: true }), drug('b', {}, { hidden: true })];
  const filled = (id, over) => ({ ...buildBlankRow({ drug: drug(id, {}), code: 'JP', discovered: 'd' }), decision: 'approve', brand: 'X', status: 'RX', source_url: '', reviewed: '2026-12-10', ...over });
  const run = (rows) => applyProposals({ rows, drugs: base(), code: 'JP' }).report;
  it('refuses BANNED and CONTROLLED with no source on approve and edit', () => {
    for (const status of ['BANNED', 'CONTROLLED']) {
      for (const decision of ['approve', 'edit']) {
        const rep = run([filled('a', { decision, status })]);
        expect(rep.applied).toHaveLength(0);
        expect(rep.refused[0].reason).toBe(`${status} needs a source: fill in the source_url column`);
      }
    }
  });
  it('refuses a status taken from suggested_status, and a whitespace-only source', () => {
    expect(run([filled('a', { status: '', suggested_status: 'CONTROLLED' })]).refused[0].reason).toContain('CONTROLLED needs a source');
    expect(run([filled('a', { status: 'BANNED', source_url: '  ' })]).refused[0].reason).toContain('BANNED needs a source');
  });
  it('still applies RX and UNCONFIRMED with no source, and runs later rows', () => {
    const rep = run([filled('a', { status: 'CONTROLLED' }), filled('b', { status: 'RX' })]);
    expect(rep.refused).toHaveLength(1);
    expect(rep.applied.map((x) => x.drugId)).toEqual(['b']);
    expect(run([filled('a', { status: 'UNCONFIRMED' })]).applied).toHaveLength(1);
  });
  it('applies BANNED with a source', () => {
    expect(run([filled('a', { status: 'BANNED', source_url: 'https://law.example' })]).applied).toHaveLength(1);
  });

  it('CLI dry run on a full country with made-up hidden drugs', () => {
    const root = process.cwd();
    const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
    const real = path.join(root, 'src/data/drugs.json');
    const before = sha(real);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blank-'));
    try {
      const tmpDrugs = path.join(dir, 'drugs.json');
      const fake = [drug('testol', {}, { hidden: true }), drug('testtwo', {}, { hidden: true })];
      fs.writeFileSync(tmpDrugs, serializeDrugs(fake));
      const bytes = fs.readFileSync(tmpDrugs);
      const rows = [
        { ...buildBlankRow({ drug: fake[0], code: 'JP', discovered: 'd' }), decision: 'approve', brand: 'Testol', status: 'CONTROLLED', source_url: 'https://law.example', reviewed: '2026-12-10' },
        { ...buildBlankRow({ drug: fake[1], code: 'JP', discovered: 'd' }), decision: 'approve', brand: 'Testtwo', status: 'CONTROLLED', reviewed: '2026-12-10' },
      ];
      const tmpSheet = path.join(dir, 'JP.csv');
      fs.writeFileSync(tmpSheet, toCsv(rows));
      const out = execFileSync(process.execPath, ['scripts/apply-proposals.mjs', 'JP', '--drugs', tmpDrugs, '--sheet', tmpSheet], { cwd: root, encoding: 'utf8' });
      expect(out).toContain('would apply testol:');
      expect(out).toContain('refused   testtwo: CONTROLLED needs a source');
      expect(fs.readFileSync(tmpDrugs).equals(bytes)).toBe(true);
      expect(sha(real)).toBe(before);
    } finally {
      fs.rmSync(dir, { recursive: true });
    }
  });
});
