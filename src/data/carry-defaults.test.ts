import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '@/data/countries';
import carryDefaults from './carry-defaults.json';

const WRITE_ORDER = ['text', 'verdict', 'maxDays', 'applyDaysBefore', 'coversUnregistered', 'source', 'checkedAt', 'reviewed'];
const VERDICTS = ['allowed', 'limit', 'document', 'permit', 'banned'];
const CODES = COUNTRIES.map((c) => c.code);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isIsoDate = (v: unknown) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};
const isHttps = (v: unknown) => {
  try {
    return typeof v === 'string' && new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
};
const isPositiveInt = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v > 0;

function carryDefaultsProblems(value: unknown, codes: readonly string[]): string[] {
  if (!isObject(value)) return ['value must be an object'];
  const problems: string[] = [];
  for (const [cc, country] of Object.entries(value)) {
    if (!codes.includes(cc)) problems.push(`${cc}: unknown country`);
    if (!isObject(country)) {
      problems.push(`${cc}: must be an object`);
      continue;
    }
    for (const [rule, r] of Object.entries(country)) {
      const id = `${cc} ${rule}`;
      if (rule !== 'rx' && rule !== 'otc') {
        problems.push(`${id}: only rx and otc are allowed`);
        continue;
      }
      if (!isObject(r)) {
        problems.push(`${id}: must be an object`);
        continue;
      }
      for (const k of Object.keys(r)) if (!WRITE_ORDER.includes(k)) problems.push(`${id}: unknown key ${k}`);
      if (typeof r.text !== 'string' || r.text.trim() === '') problems.push(`${id}: text must be a non-empty string`);
      if (r.verdict !== undefined && !VERDICTS.includes(r.verdict as string)) problems.push(`${id}: bad verdict`);
      for (const k of ['maxDays', 'applyDaysBefore']) {
        if (r[k] !== undefined && !isPositiveInt(r[k])) problems.push(`${id}: ${k} must be a positive integer`);
      }
      if (r.coversUnregistered !== undefined && typeof r.coversUnregistered !== 'boolean') problems.push(`${id}: coversUnregistered must be a boolean`);
      if (!isHttps(r.source)) problems.push(`${id}: source must be an https URL`);
      if (!isIsoDate(r.checkedAt)) problems.push(`${id}: checkedAt must be an ISO date`);
      if (r.reviewed !== undefined && !isIsoDate(r.reviewed)) problems.push(`${id}: reviewed must be an ISO date`);
    }
  }
  return problems;
}

const good = { text: 'You may bring it.', verdict: 'allowed', maxDays: 90, coversUnregistered: false, source: 'https://example.gov/rule', checkedAt: '2026-12-15', reviewed: '2026-12-16' };
const withRule = (over: Record<string, unknown>) => ({ MX: { rx: { ...good, ...over } } });

describe('carry-defaults.json', () => {
  it('has no problems', () => expect(carryDefaultsProblems(carryDefaults, CODES)).toEqual([]));
});

describe('carryDefaultsProblems', () => {
  it('passes a valid fixture', () => expect(carryDefaultsProblems({ MX: { rx: good, otc: good } }, CODES)).toEqual([]));
  it('flags a value that is not an object', () => expect(carryDefaultsProblems([], CODES)).not.toEqual([]));
  it('flags an unknown country', () => expect(carryDefaultsProblems({ ZZ: { rx: good } }, CODES)).toEqual(['ZZ: unknown country']));
  it('flags a key other than rx or otc', () => expect(carryDefaultsProblems({ MX: { controlled: good } }, CODES)).not.toEqual([]));
  it('flags a key the script does not write', () => expect(carryDefaultsProblems(withRule({ quote: 'x' }), CODES)).not.toEqual([]));
  it('flags a bad verdict', () => expect(carryDefaultsProblems(withRule({ verdict: 'maybe' }), CODES)).not.toEqual([]));
  it.each([0, 1.5])('flags maxDays of %s', (n) => expect(carryDefaultsProblems(withRule({ maxDays: n }), CODES)).not.toEqual([]));
  it('flags an http source', () => expect(carryDefaultsProblems(withRule({ source: 'http://example.gov' }), CODES)).not.toEqual([]));
  it('flags a bad checkedAt', () => expect(carryDefaultsProblems(withRule({ checkedAt: '2026-13-01' }), CODES)).not.toEqual([]));
  it('flags a non-ISO reviewed', () => expect(carryDefaultsProblems(withRule({ reviewed: '15/12/2026' }), CODES)).not.toEqual([]));
  it('flags a missing text', () => expect(carryDefaultsProblems(withRule({ text: undefined }), CODES)).not.toEqual([]));
});
