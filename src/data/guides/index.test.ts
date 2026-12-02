import { describe, expect, it } from 'vitest';
import { GUIDES, guideFor, reviewNote } from './index';
import type { CountryCode } from '../types';

const isHttps = (url: string) => /^https:\/\/\S+$/.test(url);

/** YYYY-MM-DD that names a day on the calendar ("2026-02-30" fails). */
const isRealDate = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
};

describe('isRealDate', () => {
  it('accepts real days and rejects impossible or malformed ones', () => {
    expect(isRealDate('2026-12-01')).toBe(true);
    expect(isRealDate('2028-02-29')).toBe(true);
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('2026-13-45')).toBe(false);
    expect(isRealDate('2026-1-5')).toBe(false);
  });
});

describe('reviewNote', () => {
  it('says nothing until a pharmacist has reviewed the guide', () => {
    expect(reviewNote({ intro: 'x', sections: [], source: 'https://a.b' })).toBeNull();
    expect(reviewNote({ intro: 'x', sections: [], source: 'https://a.b', reviewedAt: '2026-12-01' })).toBeNull();
  });

  it('names the role and date, never a person', () => {
    expect(reviewNote({ intro: 'x', sections: [], source: 'https://a.b', reviewedAt: '2026-12-01', reviewedBy: 'pharmacist' })).toBe(
      'Reviewed by an Rx Abroad pharmacist · Dec 1, 2026',
    );
  });
});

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
        if (guide!.reviewedAt !== undefined) expect(isRealDate(guide!.reviewedAt)).toBe(true);
        if (guide!.reviewedBy !== undefined) expect(guide!.reviewedBy).toBe('pharmacist');
      });
    });
  }
});
