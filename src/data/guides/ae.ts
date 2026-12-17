import type { CountryGuide } from './types';

const EDE = 'https://www.ede.gov.ae/en/w/issue-of-permit-to-import-medicines-for-personal-use';
const MOHAP_2012 = 'https://mohap.gov.ae/documents/20117/1212145/moh_guidelines_2012_for_carrying_of_personal_medicines_with_travelers_in_to_the_united_arab_emirates-842.pdf/0840b897-bbb6-c717-1b6e-c35ccf892790';
const DUBAI_CUSTOMS = 'https://www.dubaicustoms.gov.ae/en/mobile/Pages/DutyPayableforExcessQuantityValue.aspx';

export const AE_GUIDE: CountryGuide = {
  intro: 'The UAE limits prescription medicines to a 3-month supply, and has extra rules for controlled and semi-controlled ones.',
  source: EDE,
  sections: [
    {
      title: 'Controlled medicines',
      body: 'Medicines on the Emirates Drug Establishment (EDE) list, such as pseudoephedrine. Bring no more than you need for your stay, up to three months. Carry your prescription and a medical report. The prescription must be from the last 3 months, and the medical report from the last year. You can also apply ahead for a free permit from the EDE, which takes about one working day.',
      link: { label: 'Emirates Drug Establishment: permit to import medicines for personal use', href: EDE },
    },
    {
      title: 'Semi-controlled medicines',
      body: 'Sertraline, escitalopram, fluoxetine, duloxetine, bupropion, trazodone and dextromethorphan. These are semi-controlled here, which limits how pharmacies dispense them. They are not on the list of medicines travelers need approval for, so carry your prescription and bring no more than three months’ supply.',
      link: { label: 'Emirates Drug Establishment: permit to import medicines for personal use', href: EDE },
    },
    {
      title: 'Other prescription medicines',
      body: 'Bring no more than you need for your stay, up to 3 months, with your prescription.',
      link: { label: 'UAE Ministry of Health: guidelines for travelers carrying personal medicines', href: MOHAP_2012 },
    },
    {
      title: 'Arriving in Dubai',
      body: 'Dubai Customs also asks for the prescription to be stamped by the UAE embassy in your country, and for medicines to be in their original packaging and not expired.',
      link: { label: 'Dubai Customs: allowances for passengers', href: DUBAI_CUSTOMS },
    },
  ],
};
