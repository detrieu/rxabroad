import type { CountryGuide } from './types';

const SALUTE = 'https://www.salute.gov.it/new/en/tema/medicinali-stupefacenti-e-precursori-di-droghe/travelling-internationally-medicines-containing/';

export const IT_GUIDE: CountryGuide = {
  intro: 'Italy asks for paperwork only for controlled medicines.',
  source: SALUTE,
  reviewedAt: '2026-12-02',
  reviewedBy: 'pharmacist',
  sections: [
    {
      title: 'Narcotics and psychotropics',
      body: 'Oxycodone, tramadol, methylphenidate, alprazolam and similar. Italy does not issue a permit in advance. Officially, you need a certificate showing the medicine was lawfully prescribed. At the least, carry the medicine in its original labeled container with your prescription.',
      steps: [
        'The certificate is based on a valid prescription and names you, the prescriber, the medicine, its strength, the quantity and the length of treatment.',
        'Italy asks for it to be endorsed by the health authority of your home country, and treats it as valid for up to 30 days.',
        'If you carry only one package, a valid prescription is enough.',
        'Keep the documents with you for your whole stay.',
      ],
      link: { label: 'Italian Ministry of Health: travelling with controlled medicines', href: SALUTE },
    },
    {
      title: 'Other medicines',
      body: 'Italy has no specific rule for other medicines. Carrying your prescription is sensible in case you are asked.',
      link: { label: 'Italian Ministry of Health: travelling with controlled medicines', href: SALUTE },
    },
  ],
};
