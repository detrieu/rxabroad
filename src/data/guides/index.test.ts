import { describe, expect, it } from 'vitest';
import { GUIDES, guideFor } from './index';
import type { CountryCode } from '../types';

const isHttps = (url: string) => /^https:\/\/\S+$/.test(url);

describe('bringing-in guides', () => {
  it('covers exactly the five countries with a guide', () => {
    expect(Object.keys(GUIDES).sort()).toEqual(['DE', 'ES', 'FR', 'IT', 'JP']);
  });

  it('returns nothing for a country without a guide', () => {
    expect(guideFor('US' as CountryCode)).toBeUndefined();
    expect(guideFor('AE' as CountryCode)).toBeUndefined();
  });

  for (const [code, guide] of Object.entries(GUIDES)) {
    describe(code, () => {
      it('has an intro, a source and at least one section', () => {
        expect(guide!.intro.trim()).not.toBe('');
        expect(isHttps(guide!.source)).toBe(true);
        expect(guide!.sections.length).toBeGreaterThan(0);
      });

      it('links every section to an https source with a label', () => {
        for (const s of guide!.sections) {
          expect(s.link.label.trim()).not.toBe('');
          expect(isHttps(s.link.href)).toBe(true);
        }
      });

      it('has unique section titles and steps (they are React keys)', () => {
        const titles = guide!.sections.map((s) => s.title);
        expect(new Set(titles).size).toBe(titles.length);
        for (const s of guide!.sections) {
          if (s.steps) expect(new Set(s.steps).size).toBe(s.steps.length);
        }
      });

      it('has no stray whitespace in its copy', () => {
        const texts = [guide!.intro, ...guide!.sections.flatMap((s) => [s.title, s.body, ...(s.steps ?? [])])];
        for (const t of texts) {
          expect(t).toBe(t.trim());
          expect(t).not.toMatch(/\s{2,}|\n/);
        }
      });

      it('keeps the review fields well formed when set', () => {
        if (guide!.reviewedAt !== undefined) expect(guide!.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        if (guide!.reviewedBy !== undefined) expect(guide!.reviewedBy).toBe('pharmacist');
      });
    });
  }
});
