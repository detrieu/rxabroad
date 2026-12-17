import { describe, expect, it } from 'vitest';
import type { Rule } from '@/data/carry-rules';
import { applyBy, carryRowLines, dayLimitText, daysLabel, overMaxDays, tripCheck } from './trip-check';

const RULE: Rule = { text: 'Fixture rule.', applyDaysBefore: 14, maxDays: 30 };
const trip = (depart: string | null, days: number | null) => ({ depart, days });

describe('applyBy', () => {
  it('counts back across month, year and leap-day boundaries', () => {
    expect(applyBy('2027-05-01', 1)).toBe('2027-04-30');
    expect(applyBy('2027-01-05', 14)).toBe('2026-12-22');
    expect(applyBy('2028-03-01', 1)).toBe('2028-02-29');
    expect(applyBy('2027-03-01', 1)).toBe('2027-02-28');
  });
  it('gives the departure date for 0 days', () => {
    expect(applyBy('2027-03-01', 0)).toBe('2027-03-01');
  });
});

describe('overMaxDays', () => {
  it('is over only above the limit', () => {
    expect(overMaxDays(91, 90)).toBe(true);
    expect(overMaxDays(90, 90)).toBe(false);
  });
});

describe('tripCheck', () => {
  it('sets both checks when they apply', () => {
    expect(tripCheck(RULE, 'default', trip('2027-03-15', 31))).toEqual({ applyBy: '2027-03-01', overMax: { maxDays: 30 } });
  });
  it('does not flag days equal to the limit', () => {
    expect(tripCheck(RULE, 'default', trip('2027-03-15', 30)).overMax).toBeUndefined();
  });
  it('needs a departure date for applyBy and a length for overMax', () => {
    expect(tripCheck(RULE, 'default', trip(null, 31)).applyBy).toBeUndefined();
    expect(tripCheck(RULE, 'default', trip('2027-03-15', null)).overMax).toBeUndefined();
  });
  it('is empty for a rule without the fields, no rule, or kind none', () => {
    expect(tripCheck({ text: 'x' }, 'default', trip('2027-03-15', 31))).toEqual({});
    expect(tripCheck(undefined, 'controlled', trip('2027-03-15', 31))).toEqual({});
    expect(tripCheck(RULE, 'none', trip('2027-03-15', 31))).toEqual({});
  });
});

describe('carryRowLines', () => {
  it('adds nothing when there is no carry rule', () => {
    expect(carryRowLines({ kind: 'none' }, trip('2027-03-15', 31))).toEqual([]);
  });
  it('adds the apply-by line', () => {
    const lines = carryRowLines({ rule: RULE, kind: 'default' }, trip('2027-03-15', null));
    expect(lines.map((l) => l.text)).toContain('Apply by Mar 1, 2027');
  });
  it('adds the day-limit line, with the trip length only above the limit', () => {
    const over = carryRowLines({ rule: RULE, kind: 'default' }, trip(null, 31));
    expect(over).toContainEqual({ kind: 'dayLimit', text: 'Allowed up to 30 days. Your trip is 31 days.' });
    const at = carryRowLines({ rule: RULE, kind: 'default' }, trip(null, 30));
    expect(at).toContainEqual({ kind: 'dayLimit', text: 'Allowed up to 30 days.' });
  });
  it('adds no day-limit line without maxDays or for kind none', () => {
    expect(carryRowLines({ rule: { text: 'x' }, kind: 'default' }, trip(null, 31))).toEqual([]);
    expect(carryRowLines({ rule: RULE, kind: 'none' }, trip(null, 31))).toEqual([]);
  });
  it('adds nothing for a controlled medicine with no rule', () => {
    expect(carryRowLines({ caution: 'BANNED', kind: 'controlled' }, trip('2027-03-15', 31))).toEqual([]);
  });
});

describe('dayLimitText', () => {
  it('gives the limit alone at or below it, or with no trip length', () => {
    expect(dayLimitText(30, 20)).toBe('Allowed up to 30 days.');
    expect(dayLimitText(30, 30)).toBe('Allowed up to 30 days.');
    expect(dayLimitText(30, null)).toBe('Allowed up to 30 days.');
    expect(dayLimitText(1, null)).toBe('Allowed up to 1 day.');
  });
  it('adds the trip length above the limit', () => {
    expect(dayLimitText(30, 45)).toBe('Allowed up to 30 days. Your trip is 45 days.');
  });
});

describe('daysLabel', () => {
  it('uses the singular for one day', () => {
    expect(daysLabel(1)).toBe('1 day');
    expect(daysLabel(14)).toBe('14 days');
  });
});
