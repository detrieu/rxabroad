import type { CountryGuide } from './types';

const HOME_OFFICE = 'https://www.gov.uk/guidance/controlled-drugs-personal-licences';

export const GB_GUIDE: CountryGuide = {
  intro: 'Controlled medicines need a letter from your prescriber.',
  source: HOME_OFFICE,
  sections: [
    {
      title: 'Controlled medicines',
      body: 'You may bring up to a 3-month supply, prescribed to you in the country where you live. Carry it on you, with a letter from your prescriber.',
      steps: ['For more than a 3-month supply you need a personal licence from the Home Office.'],
      link: { label: 'Home Office: controlled drugs and personal licences', href: HOME_OFFICE },
    },
  ],
};
