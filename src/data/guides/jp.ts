import type { CountryGuide } from './types';

const MHLW = 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/tp010401-1_00001.html';

export const JP_GUIDE: CountryGuide = {
  intro: 'Japan’s rule depends on the medicine, so find yours below.',
  source: MHLW,
  reviewedAt: '2026-12-02',
  reviewedBy: 'pharmacist',
  sections: [
    {
      title: 'Narcotics and stimulant raw materials',
      body: 'Oxycodone, hydrocodone, morphine, fentanyl, lisdexamfetamine (Vyvanse), and products with more than 10% pseudoephedrine. You need written permission before you travel, for any quantity.',
      steps: [
        'Apply to the Narcotics Control Department at least 14 days before you travel. Last-minute applications are not accepted.',
        'Send the import application form, a doctor’s certificate and photos of the medicine packaging.',
        'The certificate must give your name, address, the specific medical reason, each medicine with its dose and strength, and the prescriber’s signature, dated within the last 3 months.',
        'Carry the permit and show it at customs.',
      ],
      link: { label: 'Narcotics Control Department: how to apply', href: 'https://www.ncd.mhlw.go.jp/en/application2.html' },
    },
    {
      title: 'Psychotropics',
      body: 'Alprazolam, methylphenidate, zolpidem, diazepam and similar. No permission is needed up to a set total quantity (for example alprazolam 72 mg, methylphenidate 2.16 g, zolpidem 300 mg, diazepam 1.2 g). For more than that, or for injections, carry a doctor’s certificate stating your condition and the amount you need.',
      link: { label: 'Quantity limit for each psychotropic', href: 'https://www.ncd.mhlw.go.jp/dl_data/keitai/total.pdf' },
    },
    {
      title: 'Other medicines above the free allowance',
      body: 'Without paperwork you may bring a 1-month supply of prescription medicines or self-injection kits, a 2-month supply of non-prescription medicines, and 24 units of each cream, drop or other external medicine. For more, you need an import confirmation (Yunyu Kakunin-sho, formerly Yakkan Shoumei) before you leave home.',
      steps: [
        'Create an account on the health ministry’s online application system.',
        'Apply under “import for personal use” and attach the supporting files.',
        'A Regional Bureau of Health and Welfare reviews it and issues the certificate, which you download from the system.',
        'Show the certificate at customs when you arrive.',
      ],
      link: { label: 'Import confirmation: online application', href: 'https://impconf.mhlw.go.jp/about_en.htm' },
    },
    {
      title: 'Not allowed',
      body: 'Amphetamine and methamphetamine medicines, including Adderall, cannot be brought in by any traveler, even with a prescription. Do not bring them.',
      link: { label: 'Health ministry: bringing medicines into Japan', href: MHLW },
    },
  ],
};
