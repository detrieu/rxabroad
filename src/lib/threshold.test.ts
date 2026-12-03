import { describe, expect, it } from 'vitest';
import { compareToThreshold, formatGrams, hasThreshold, parsePositive, thresholdSentence, totalActiveMg } from './threshold';

describe('totalActiveMg', () => {
  it('multiplies dose, doses a day and days', () => {
    expect(totalActiveMg(10, 3, 30)).toBe(900);
    expect(totalActiveMg(0.5, 2, 7)).toBe(7);
  });
});

describe('compareToThreshold', () => {
  it('is within at or under the threshold, over above it', () => {
    expect(compareToThreshold(72, 72)).toBe('within');
    expect(compareToThreshold(71.9, 72)).toBe('within');
    expect(compareToThreshold(72.1, 72)).toBe('over');
  });
});

describe('formatGrams', () => {
  it.each([
    [72, '0.072'],
    [2160, '2.16'],
    [1000, '1'],
    [100000, '100'],
    [1234.5678, '1.235'],
    [0.1 * 3, '0'],
    [300.0000001, '0.3'],
    [0, '0'],
    [1500, '1.5'],
  ])('formats %s mg as %s g', (mg, out) => {
    expect(formatGrams(mg)).toBe(out);
  });
});

describe('parsePositive', () => {
  it.each([
    ['10', 10],
    [' 2.5 ', 2.5],
    ['', null],
    ['  ', null],
    ['0', null],
    ['-1', null],
    ['abc', null],
    ['Infinity', null],
  ])('parses %j as %s', (input, out) => {
    expect(parsePositive(input)).toBe(out);
  });
});

describe('hasThreshold', () => {
  it('accepts only a finite number above zero', () => {
    expect(hasThreshold(undefined)).toBe(false);
    expect(hasThreshold(0)).toBe(false);
    expect(hasThreshold(-5)).toBe(false);
    expect(hasThreshold(NaN)).toBe(false);
    expect(hasThreshold(72)).toBe(true);
  });
});

describe('thresholdSentence', () => {
  it('names a doctor’s certificate when the rule asks for one', () => {
    expect(thresholdSentence(30, 72, 'certificate')).toBe('Total for your trip: 0.03 g. Limit without a doctor’s certificate: 0.072 g.');
  });

  it('names a permit by default', () => {
    expect(thresholdSentence(900, 2160)).toBe('Total for your trip: 0.9 g. Limit without a permit: 2.16 g.');
  });
});
