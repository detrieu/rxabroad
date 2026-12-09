import { describe, expect, it } from 'vitest';
import { isOptedOut, stripQueryAndHash } from './analytics';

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
