import type { CountryGuide } from './types';

const DOUANE = 'https://www.douane.gouv.fr/demarche/vous-voyagez-avec-des-medicaments';

export const FR_GUIDE: CountryGuide = {
  intro: 'France asks for your original prescription, and limits how much you bring.',
  source: DOUANE,
  reviewedAt: '2026-12-02',
  reviewedBy: 'pharmacist',
  sections: [
    {
      title: 'Narcotics and psychotropics',
      body: 'Oxycodone, methylphenidate, alprazolam and similar. Officially, you must carry the medicine yourself and be able to show the original prescription. At the least, carry it in its original labeled container with your prescription.',
      steps: [
        'Bring only the amount your prescription covers. If it does not state a duration, the limit is about four weeks of treatment.',
        'A translation of the prescription into English or French helps.',
        'France does not require a permit of its own to enter.',
      ],
      link: { label: 'French customs: travelling with medicines', href: DOUANE },
    },
    {
      title: 'Other medicines',
      body: 'You may bring up to a three-month supply without paperwork. For more, carry the original prescription, which can cover up to one year of treatment.',
      link: { label: 'French customs: travelling with medicines', href: DOUANE },
    },
  ],
};
