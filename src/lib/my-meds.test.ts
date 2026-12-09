import { describe, expect, it } from 'vitest';
import { parseLayovers, parseTripDates, serializeTripDates } from './my-meds';

describe('parseTripDates', () => {
  it('reads a valid value', () => {
    expect(parseTripDates('2027-03-01|14')).toEqual({ depart: '2027-03-01', days: 14 });
  });
  it('reads missing or malformed values as unset', () => {
    expect(parseTripDates(null)).toEqual({ depart: null, days: null });
    expect(parseTripDates('garbage')).toEqual({ depart: null, days: null });
    expect(parseTripDates('a|b|c')).toEqual({ depart: null, days: null });
  });
  it('drops an invalid date and keeps the days', () => {
    expect(parseTripDates('2027-02-30|14')).toEqual({ depart: null, days: 14 });
    expect(parseTripDates('2027-3-1|14')).toEqual({ depart: null, days: 14 });
  });
  it('drops invalid days and keeps the date', () => {
    for (const d of ['0', '366', '7.5', 'abc', '-3']) {
      expect(parseTripDates(`2027-03-01|${d}`)).toEqual({ depart: '2027-03-01', days: null });
    }
  });
  it('reads an empty date', () => {
    expect(parseTripDates('|14')).toEqual({ depart: null, days: 14 });
  });
});

describe('serializeTripDates', () => {
  it('returns null when both are unset', () => {
    expect(serializeTripDates({ depart: null, days: null })).toBeNull();
  });
  it('keeps an empty part', () => {
    expect(serializeTripDates({ depart: '2027-03-01', days: null })).toBe('2027-03-01|');
  });
  it('round-trips', () => {
    const t = { depart: '2027-03-01', days: 14 };
    expect(parseTripDates(serializeTripDates(t))).toEqual(t);
  });
});

describe('parseLayovers', () => {
  it('keeps only stops on the trip', () => {
    expect(parseLayovers('JP,FR,XX', ['FR', 'DE'])).toEqual(['FR']);
  });
  it('returns them in trip order', () => {
    expect(parseLayovers('DE,FR', ['FR', 'DE'])).toEqual(['FR', 'DE']);
  });
  it('handles null and duplicates', () => {
    expect(parseLayovers(null, ['FR'])).toEqual([]);
    expect(parseLayovers('FR,FR', ['FR'])).toEqual(['FR']);
  });
});
