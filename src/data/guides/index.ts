import { formatDate } from '@/lib/dates';
import type { CountryCode } from '../types';
import type { CountryGuide } from './types';
import { DE_GUIDE } from './de';
import { ES_GUIDE } from './es';
import { FR_GUIDE } from './fr';
import { IT_GUIDE } from './it';
import { JP_GUIDE } from './jp';

export type { CountryGuide, GuideLink, GuideSection } from './types';

export const GUIDES: Partial<Record<CountryCode, CountryGuide>> = {
  DE: DE_GUIDE,
  FR: FR_GUIDE,
  ES: ES_GUIDE,
  IT: IT_GUIDE,
  JP: JP_GUIDE,
};

export const guideFor = (code: CountryCode): CountryGuide | undefined => GUIDES[code];

/** The line shown under a guide once a pharmacist has reviewed it. Names the role, never the person (see CLAUDE.md). */
export const reviewNote = (guide: CountryGuide): string | null =>
  guide.reviewedAt && guide.reviewedBy === 'pharmacist'
    ? `Reviewed by an Rx Abroad pharmacist · ${formatDate(guide.reviewedAt)}`
    : null;
