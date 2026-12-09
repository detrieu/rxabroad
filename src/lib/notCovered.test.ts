import { describe, expect, it } from 'vitest';
import { normaliseQuery, showNotCovered } from './notCovered';

describe('showNotCovered', () => {
  it('shows when no covered match was reported', () => {
    expect(showNotCovered('zestoretic', null)).toBe(true);
  });
  it('hides when a covered match was reported for the same query', () => {
    expect(showNotCovered('  Zestoretic ', normaliseQuery('zestoretic'))).toBe(false);
  });
  it('shows again when the query has changed since the match', () => {
    expect(showNotCovered('zestoretic 20', 'zestoretic')).toBe(true);
  });
});
