import type { CountryGuide } from './types';

const HSA_GUIDE = 'https://file.go.gov.sg/document-guide-for-bringing-in-personal-medications.pdf';
const HSA_PAGE = 'https://www.hsa.gov.sg/travelling-with-medication-and-medical-devices/personal-medications/';

export const SG_GUIDE: CountryGuide = {
  intro: 'Controlled medicines need approval from Singapore in advance.',
  source: HSA_GUIDE,
  sections: [
    {
      title: 'Controlled medicines',
      body: 'You need approval from Singapore’s Health Sciences Authority (HSA) before you travel, and may bring at most a 3-month supply, in the original labeled container. No approval is needed if you stay inside the airport transit zone.',
      link: { label: 'HSA: document guide for bringing in personal medications', href: HSA_GUIDE },
    },
    {
      title: 'Other prescription medicines',
      body: 'Bring up to 3 months’ supply. Carry a copy of the prescription or doctor’s letter, and keep each medicine in its original container, labelled by the dispensing pharmacy.',
      link: { label: 'HSA: document guide for bringing in personal medications', href: HSA_PAGE },
    },
  ],
};
