import { describe, expect, it } from 'vitest';
import { CHECKED_HREF, isOptedOut, measuredUrl, stripQueryAndHash } from './analytics';

describe('stripQueryAndHash', () => {
  it.each([
    ['/?q=zoloft&c=JP', '/'],
    ['/drug/sertraline/japan?x=1#top', '/drug/sertraline/japan'],
    ['/drug/sertraline/japan', '/drug/sertraline/japan'],
    ['https://rxabroad.com/?q=zoloft&c=JP', 'https://rxabroad.com/'],
    ['/a#b?c', '/a'],
    ['/a?', '/a'],
    ['', ''],
  ])('%s -> %s', (input, expected) => {
    expect(stripQueryAndHash(input)).toBe(expected);
  });
});

describe('measuredUrl', () => {
  it.each([
    [CHECKED_HREF, '/my-meds/checked'],
    ['https://rxabroad.com/my-meds?check=1', 'https://rxabroad.com/my-meds/checked'],
    ['/my-meds?check=1#trip=oxycodone', '/my-meds/checked'],
    ['/my-meds', '/my-meds'],
    ['/my-meds?check=2', '/my-meds'],
    ['/my-meds#?check=1', '/my-meds'],
    ['/?q=zoloft&check=1', '/'],
    ['/drug/sertraline/japan?check=1', '/drug/sertraline/japan'],
    ['', ''],
  ])('%s -> %s', (input, expected) => {
    expect(measuredUrl(input)).toBe(expected);
  });
});

describe('isOptedOut', () => {
  it.each([
    ['1', undefined, true],
    [undefined, true, true],
    ['1', true, true],
    ['0', false, false],
    [null, undefined, false],
    [undefined, undefined, false],
    ['unspecified', false, false],
  ] as const)('(%s, %s) -> %s', (dnt, gpc, expected) => {
    expect(isOptedOut(dnt, gpc)).toBe(expected);
  });
});
