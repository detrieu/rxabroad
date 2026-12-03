import type { CountryGuide } from './types';

const AEMPS = 'https://www.aemps.gob.es/industria-farmaceutica/comercio-exterior/medicamentos-destinados-al-tratamiento-de-los-viajeros/';

export const ES_GUIDE: CountryGuide = {
  intro: 'Spain asks for a permit only for controlled medicines.',
  source: AEMPS,
  reviewedAt: '2026-12-02',
  reviewedBy: 'pharmacist',
  sections: [
    {
      title: 'Narcotics and psychotropics',
      body: 'Oxycodone, methylphenidate, lisdexamfetamine (Elvanse), alprazolam and similar. Officially, you need a permit from the Spanish medicines agency (AEMPS) before you travel. At the least, carry the medicine in its original labeled container with your prescription.',
      steps: [
        'Email the agency’s narcotics and psychotropics unit, following the instructions on its page. Spanish consulates advise applying at least 10 days ahead.',
        'Send the application form, a signed medical certificate giving your diagnosis, treatment and daily dose, your prescription, a copy of your passport and your travel tickets.',
        'The permit covers up to three months of treatment and is valid for three months.',
        'Carry the permit with the medicine and show it if asked.',
      ],
      link: { label: 'Spanish medicines agency: travelers’ medicines', href: AEMPS },
    },
    {
      title: 'Other medicines',
      body: 'You may bring up to a three-month supply, in line with your prescription. Carry the prescription or a doctor’s report, as border officials may ask for it.',
      link: { label: 'Spanish medicines agency: travelers’ medicines', href: AEMPS },
    },
  ],
};
