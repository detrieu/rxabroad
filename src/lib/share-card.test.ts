import { describe, expect, it } from 'vitest';
import { SHOWN_COUNTRIES } from '@/data/countries';
import { STATUS } from '@/data/status';
import type { CountryEntry, Drug } from '@/data/types';
import { formatDate } from '@/lib/dates';
import { checkedLine, shareCard } from './share-card';

const entry = (over: Partial<CountryEntry> = {}): CountryEntry => ({
  brand: 'X', status: 'RX', confidence: 'high', note: null, source: null, ...over,
});
const verified = { registry: 'R', id: '1', url: 'https://example.org', checked: '2026-11-20', checks: [] };
const drug = (countries: Drug['countries']): Drug => ({
  id: 'testol', generic: 'Testol', usAlt: null, cls: 'Test', atc: 'T00', countries,
});

describe('checkedLine', () => {
  it('uses verified.checked', () => {
    expect(checkedLine({ verified })).toBe('Checked ' + formatDate('2026-11-20'));
  });
  it('uses reviewed when there is no verification', () => {
    expect(checkedLine({ reviewed: '2026-10-02' })).toBe('Checked ' + formatDate('2026-10-02'));
  });
  it('prefers verified when both are present', () => {
    expect(checkedLine({ verified, reviewed: '2026-10-02' })).toBe('Checked ' + formatDate('2026-11-20'));
  });
  it('is null with neither', () => {
    expect(checkedLine({})).toBeNull();
  });
});

describe('shareCard', () => {
  it('returns null for a hidden drug', () => {
    const hidden = { ...drug({ JP: entry() }), hidden: true };
    expect(shareCard([hidden], 'testol', 'japan')).toBeNull();
  });

  const drugs = [drug({ JP: entry({ verified }), DE: entry({ status: 'BANNED' }) })];

  it('maps status labels', () => {
    expect(shareCard(drugs, 'testol', 'japan')?.statusLabel).toBe(STATUS.RX.label);
    expect(shareCard(drugs, 'testol', 'germany')?.statusLabel).toBe(STATUS.BANNED.label);
  });
  it('returns the matching shown country and generic', () => {
    const card = shareCard(drugs, 'testol', 'japan');
    expect(card?.country).toBe(SHOWN_COUNTRIES.find((c) => c.code === 'JP'));
    expect(card?.generic).toBe('Testol');
    expect(card?.checked).toBe('Checked ' + formatDate('2026-11-20'));
  });
  it('gives Status unknown for a shown country with no entry', () => {
    const card = shareCard(drugs, 'testol', 'france');
    expect(card?.statusLabel).toBe(STATUS.UNCONFIRMED.label);
    expect(card?.statusLabel).toBe('Status unknown');
    expect(card?.checked).toBeNull();
  });
  it('is null for an unknown id, unknown slug or hidden country', () => {
    expect(shareCard(drugs, 'nope', 'japan')).toBeNull();
    expect(shareCard(drugs, 'testol', 'atlantis')).toBeNull();
    expect(shareCard(drugs, 'testol', 'india')).toBeNull();
  });
});
