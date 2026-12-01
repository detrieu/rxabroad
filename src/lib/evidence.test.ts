import { describe, expect, it } from 'vitest';
import type { CountryEntry, Verification } from '@/data';
import { evidenceFor, whatWasChecked } from './evidence';

const verification = (checks: Verification['checks']): Verification => ({
  registry: 'Health Canada DPD',
  id: '123',
  url: 'https://example.org',
  checked: '2026-11-20',
  checks,
});

const entry = (extra: Partial<CountryEntry> = {}): CountryEntry => ({
  brand: 'Tylenol',
  status: 'OTC',
  confidence: 'medium',
  note: null,
  source: null,
  ...extra,
});

describe('evidenceFor', () => {
  it('prefers a registry check over a pharmacist review', () => {
    const verified = verification(['brand']);
    expect(evidenceFor(entry({ verified, reviewed: '2026-11-20' }))).toEqual({ kind: 'verified', verified });
  });

  it('falls back to the review date', () => {
    expect(evidenceFor(entry({ reviewed: '2026-11-20' }))).toEqual({ kind: 'reviewed', reviewed: '2026-11-20' });
  });

  it('falls back to confidence when nothing checked the entry', () => {
    expect(evidenceFor(entry({ confidence: 'low' }))).toEqual({ kind: 'unchecked', confidence: 'low' });
  });
});

describe('whatWasChecked', () => {
  it('describes an absence check', () => {
    expect(whatWasChecked(verification(['absent']))).toBe('It lists no medicine with this ingredient.');
  });

  it('names the brand and the status when both were checked', () => {
    expect(whatWasChecked(verification(['brand', 'status']))).toBe(
      'This name is registered there with this ingredient, and the legal status shown matches.',
    );
  });

  it('falls back to the ingredient without a brand check', () => {
    expect(whatWasChecked(verification(['ingredient']))).toBe('Medicines with this ingredient are registered there.');
  });
});
