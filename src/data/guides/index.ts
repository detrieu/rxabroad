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
