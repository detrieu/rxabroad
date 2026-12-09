import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STATUS } from '@/data/status';
import { loadDrugs, saveDrugs, serializeDrugs } from '../verify/lib.mjs';
import {
  COLUMNS, STATUSES, applyProposals, buildRow, formatReport, hasDiscover, inScope, markedRows, parseCsv, parseSheet, proposeRows, toCsv,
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
    expect(reasons(sheetRow('beta', { reviewed: '' }))).toBe('reviewed date missing');
    expect(reasons(sheetRow('beta', { reviewed: '08/12/2026' }))).toBe('reviewed must be YYYY-MM-DD');
    expect(reasons(sheetRow('beta', { decision: 'maybe' }))).toBe('decision must be approve, edit or reject, not "maybe"');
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
