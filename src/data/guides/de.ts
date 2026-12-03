import type { CountryGuide } from './types';

const BFARM = 'https://www.bfarm.de/EN/Federal-Opium-Agency/Narcotic-drugs/Travelling-with-narcotic-drugs/_node.html';

export const DE_GUIDE: CountryGuide = {
  intro: 'Germany asks for paperwork only for narcotic medicines.',
  source: BFARM,
  reviewedAt: '2026-12-02',
  reviewedBy: 'pharmacist',
  sections: [
    {
      title: 'Narcotics',
      body: 'Oxycodone, methylphenidate, dexamfetamine and similar. Officially, you need a doctor’s certificate for each one. At the least, carry the medicine in its original labeled container with your prescription.',
      steps: [
        'Arriving from outside the Schengen area, such as from the US: Germany’s regulator recommends a multilingual certificate from your doctor giving the single and daily dose, the international name of the active substance and the length of your trip.',
        'The certificate should be endorsed by the health authority where you live.',
        'Arriving from another Schengen country: carry the Schengen certificate (Article 75), endorsed by your health authority.',
        'Either way it covers trips of up to 30 days, with a separate certificate for each medicine.',
      ],
      link: { label: 'German medicines regulator: travelling with narcotics', href: BFARM },
    },
    {
      title: 'Other medicines',
      body: 'The regulator’s guidance covers narcotics only. For other medicines, carrying your prescription is sensible in case you are asked.',
      link: { label: 'German medicines regulator: travelling with narcotics', href: BFARM },
    },
  ],
};
