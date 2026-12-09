import { describe, expect, it } from 'vitest';
import { normaliseEmail, UPDATES_CONSENT_VERSION } from './updates';

describe('normaliseEmail', () => {
  it('keeps a valid address', () => {
    expect(normaliseEmail('a@b.co')).toBe('a@b.co');
  });
  it('lower-cases and trims', () => {
    expect(normaliseEmail('A@B.CO')).toBe('a@b.co');
    expect(normaliseEmail('  a@b.co  ')).toBe('a@b.co');
  });
  it('rejects a value with no @', () => {
    expect(normaliseEmail('ab.co')).toBeNull();
  });
  it('rejects an address over 254 characters', () => {
    expect(normaliseEmail('a'.repeat(250) + '@b.co')).toBeNull();
  });
  it('rejects empty and missing values', () => {
    expect(normaliseEmail('')).toBeNull();
    expect(normaliseEmail(undefined)).toBeNull();
    expect(normaliseEmail(null)).toBeNull();
  });
});

describe('UPDATES_CONSENT_VERSION', () => {
  it('is a date', () => {
    expect(UPDATES_CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
