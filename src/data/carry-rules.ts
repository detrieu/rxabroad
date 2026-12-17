import carryDefaultsJson from './carry-defaults.json';
import type { CountryCode, CountryEntry, Drug, Status } from './types';

// What a traveler bringing their own supply needs to know, shown on the travel card and the medicine pages.

/** The general caution for a status, used where the country has no rule of its own. */
export const CAUTION_TEXT: Partial<Record<Status, string>> = {
  BANNED: 'Banned here. Do not bring it. Ask your doctor about an alternative before you travel.',
  CONTROLLED: 'Controlled here. Carry your prescription and a doctor’s letter, in original packaging. Some countries require advance permission.',
};

export type Verdict = 'allowed' | 'limit' | 'document' | 'permit' | 'banned';

// Country-specific advice for travelers carrying controlled medicines, replacing the generic caution.
// `source` is set where the text restates a rule the country publishes. `byDrug` covers countries whose
// rule differs by medicine (Japan treats narcotics, psychotropics and stimulants differently).
// `permit`, `maxSupply` and `documents` pull the key facts out of `text` for the quick reference on the medicine pages.
export type Rule = {
  text: string;
  source?: string;
  /** Whether you need the country's permission before you travel. */
  /** Yes or No, or a short phrase where the official rule and what travelers usually do differ. */
  permit?: boolean | string;
  maxSupply?: string;
  documents?: string;
  /** The most active ingredient, in mg, you can bring in total before you need `thresholdNeeds`. */
  thresholdMg?: number;
  /** What you need above `thresholdMg`. Defaults to a permit. */
  thresholdNeeds?: 'permit' | 'certificate';
  /** A concentration threshold in percent. Type-only for now: nothing reads it. */
  thresholdPct?: number;
  verdict?: Verdict;
  /** The longest supply you can bring, in days. */
  maxDays?: number;
  /** How many days before departure to apply for a permit. */
  applyDaysBefore?: number;
  /** ISO date the rule was last checked against its source. */
  checkedAt?: string;
};
/** A country-wide allowance for medicines that are not controlled there. */
export type DefaultRule = Rule & {
  source: string;
  checkedAt: string;
  /** Whether the allowance also covers medicines not registered in that country. */
  coversUnregistered?: boolean;
  /** ISO date the pharmacist ruled on it. */
  reviewed?: string;
};
export type CarryDefaults = Partial<Record<CountryCode, { rx?: DefaultRule; otc?: DefaultRule }>>;
export type CarryKind = 'controlled' | 'default' | 'none';
export type CarryRuleResult = { rule?: Rule; caution?: 'BANNED' | 'CONTROLLED'; kind: CarryKind };
const JP_PERMIT = 'https://www.ncd.mhlw.go.jp/en/application2.html';
const JP_NARCOTIC: Rule = {
  text: 'Controlled here as a narcotic under Japanese law. You need written permission from a Regional Bureau of Health and Welfare before you travel: apply at least 14 days ahead with a doctor’s certificate. Without it you cannot bring it in, even with a prescription. Bring no more than a one-month supply.',
  source: JP_PERMIT,
  permit: true,
  maxSupply: 'One month',
  documents: 'Written permission from a Regional Bureau of Health and Welfare, and a doctor’s certificate',
};
const jpPsychotropic = (limit: string, limitMg: number): Rule => ({
  text: `Controlled here as a psychotropic under Japanese law. You may carry up to ${limit} in total without permission (not injections). For more, carry a doctor’s certificate stating your condition and the amount you need. Bring no more than a one-month supply.`,
  source: 'https://www.ncd.mhlw.go.jp/dl_data/keitai/total.pdf',
  permit: false,
  maxSupply: `One month, and up to ${limit} in total without a certificate`,
  documents: `A doctor’s certificate if you carry more than ${limit}`,
  thresholdMg: limitMg,
  thresholdNeeds: 'certificate',
});
const AE_PERMIT = 'https://www.ede.gov.ae/en/w/issue-of-permit-to-import-medicines-for-personal-use';
const AE_LISTED: Rule = {
  text: 'Controlled here. Bring no more than you need for your stay, up to three months. Carry your prescription and a medical report. You can also apply ahead for a free permit from the Emirates Drug Establishment (EDE), which takes about one working day.',
  source: AE_PERMIT,
  permit: 'Optional, from the Emirates Drug Establishment (EDE)',
  maxSupply: 'Your stay, up to three months',
  documents: 'Your prescription (issued in the last 3 months) and a medical report (issued in the last year)',
};
// Semi-controlled medicines are dispensed under extra rules in UAE pharmacies but aren't on the EDE list for travelers.
const AE_SEMI: Rule = {
  text: 'Semi-controlled here, which limits how pharmacies dispense it. It isn’t on the list of medicines travelers need approval for, so carry your prescription and bring no more than three months’ supply.',
  source: AE_PERMIT,
  permit: false,
  maxSupply: 'Up to three months',
  documents: 'Your prescription',
};
export const CONTROLLED_RULE: Partial<Record<CountryCode, Rule & { byDrug?: Record<string, Rule> }>> = {
  AE: {
    ...AE_LISTED,
    byDrug: {
      pseudoephedrine: AE_LISTED,
      ...Object.fromEntries(['sertraline', 'escitalopram', 'fluoxetine', 'duloxetine', 'bupropion', 'trazodone', 'dextromethorphan'].map((id) => [id, AE_SEMI])),
    },
  },
  DE: {
    text: 'Controlled here. Officially, you need a doctor’s certificate giving the dose, the active substance and the length of your trip, endorsed by your home health authority, for trips of up to 30 days. At the least, carry it in its original labeled container with your prescription.',
    source: 'https://www.bfarm.de/EN/Federal-Opium-Agency/Narcotic-drugs/Travelling-with-narcotic-drugs/_node.html',
    permit: false,
    maxSupply: 'Up to 30 days',
    documents: 'Your original labeled container and prescription. Officially, also a doctor’s certificate endorsed by your home health authority',
  },
  FR: {
    text: 'Controlled here. Officially, you must carry it yourself and be able to show the original prescription, with no more than the prescription covers (about four weeks if it gives no duration). At the least, carry it in its original labeled container with your prescription.',
    source: 'https://www.douane.gouv.fr/demarche/vous-voyagez-avec-des-medicaments',
    permit: false,
    maxSupply: 'What your prescription covers (about four weeks if it gives no duration)',
    documents: 'Your original prescription',
  },
  ES: {
    text: 'Controlled here. Officially, you need a permit from the Spanish medicines agency (AEMPS) before you travel, covering up to three months of treatment. At the least, carry it in its original labeled container with your prescription.',
    source: 'https://www.aemps.gob.es/industria-farmaceutica/comercio-exterior/medicamentos-destinados-al-tratamiento-de-los-viajeros/',
    permit: 'Officially, from the Spanish medicines agency (AEMPS)',
    maxSupply: 'Up to three months',
    documents: 'Your original labeled container and prescription. Officially, also the AEMPS permit',
  },
  IT: {
    text: 'Controlled here. Officially, you need a certificate based on a valid prescription, endorsed by your home health authority and valid for up to 30 days. With only one package, a valid prescription is enough. At the least, carry it in its original labeled container with your prescription.',
    source: 'https://www.salute.gov.it/new/en/tema/medicinali-stupefacenti-e-precursori-di-droghe/travelling-internationally-medicines-containing/',
    permit: false,
    maxSupply: 'Up to 30 days',
    documents: 'Your original labeled container and prescription. Officially, also a certificate endorsed by your home health authority if you bring more than one package',
  },
  US: {
    text: 'Controlled here. Keep it in the original labeled pharmacy container and bring only what you need (generally no more than a 90-day supply). Arriving from abroad, declare it at customs and carry a prescription or doctor’s note in English.',
    source: 'https://www.cbp.gov/travel/us-citizens/know-before-you-go/prohibited-and-restricted-items',
    permit: false,
    maxSupply: 'Generally up to 90 days',
    documents: 'A prescription or doctor’s note in English. Declare it at customs.',
  },
  SG: {
    text: 'Controlled here. You need approval from Singapore’s Health Sciences Authority before you travel, and may bring at most a 3-month supply, in the original labeled container. No approval is needed if you stay inside the airport transit zone.',
    source: 'https://file.go.gov.sg/document-guide-for-bringing-in-personal-medications.pdf',
    permit: true,
    maxSupply: 'Up to three months',
    documents: 'Approval from the Health Sciences Authority, and your prescription',
  },
  VN: {
    text: 'Controlled here. Without an import licence, bring no more than 7 days’ dose of a narcotic or 10 days’ dose of a psychotropic, as on your prescription, and carry the prescription.',
    source: 'https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-163-2025-nd-cp-45343.htm',
    permit: false,
    maxSupply: '7 days of a narcotic or 10 days of a psychotropic, without an import licence',
    documents: 'Your prescription',
  },
  TR: {
    text: 'Controlled here, on a red or green prescription. Carry it in its original labeled packaging with your prescription or a doctor’s report giving the medicine and your dose, and bring only enough for your stay. Show them at customs if asked.',
    source: 'https://www.incb.org/documents/Travellers/files/TUR_ENG_2017.pdf',
    permit: false,
    maxSupply: 'Enough for your stay',
    documents: 'Your prescription or a doctor’s report giving the medicine and your dose',
  },
  CA: {
    text: 'Controlled here. Bring no more than a 90-day supply, in the labeled container your pharmacy dispensed it in, and declare it to customs on arrival. A doctor’s letter is optional.',
    source: 'https://www.canada.ca/en/health-canada/services/health-concerns/controlled-substances-precursor-chemicals/controlled-substances/compliance-monitoring/travelling-into-and-out-of-canada-with-prescription-medication-containing-controlled-substances.html',
    permit: false,
    maxSupply: 'Up to 90 days',
    documents: 'Your pharmacy-labeled container. Declare it at customs.',
  },
  JP: {
    text: 'Controlled here. Japan’s rule depends on the medicine. Narcotics and stimulant raw materials need written permission before you travel (apply at least 14 days ahead); psychotropics are allowed up to a set quantity. Check which applies to yours. Bring no more than a one-month supply.',
    source: JP_PERMIT,
    maxSupply: 'One month',
    byDrug: {
      oxycodone: JP_NARCOTIC,
      hydrocodone: JP_NARCOTIC,
      alprazolam: jpPsychotropic('72 mg', 72),
      methylphenidate: jpPsychotropic('2.16 g', 2160),
      pseudoephedrine: {
        text: 'Controlled here. Products with more than 10% pseudoephedrine count as a stimulant raw material and need written permission before you travel (apply at least 14 days ahead with a doctor’s certificate). Products with 10% or less are outside that rule. Bring no more than a one-month supply.',
        source: JP_PERMIT,
        maxSupply: 'One month',
        documents: 'Written permission and a doctor’s certificate, for products over 10% pseudoephedrine',
      },
      amphetamine: {
        text: 'Banned here. Do not bring it. Japan does not let any traveler bring in amphetamine or methamphetamine medicines, even with a prescription. Ask your doctor about an alternative before you travel.',
        source: JP_PERMIT,
      },
    },
  },
  MX: {
    text: 'Controlled here. Show customs your prescription, or a permit from the health authority of the country you travel from.',
    source: 'https://www.salud.gob.mx/unidades/cdi/nom/compi/ris.html',
    permit: false,
    documents: 'Your prescription, or a permit from your home health authority',
    verdict: 'document',
    checkedAt: '2026-12-15',
  },
  GB: {
    text: 'Controlled here. You may bring up to a 3-month supply, prescribed to you in the country where you live. Carry it on you, with a letter from your prescriber.',
    source: 'https://www.gov.uk/guidance/controlled-drugs-personal-licences',
    permit: false,
    maxSupply: 'Up to three months',
    documents: 'A letter from your prescriber. Carry the medicine on you.',
    verdict: 'limit',
    maxDays: 90,
    checkedAt: '2026-12-15',
  },
  IE: {
    text: 'Controlled here. Arriving from a Schengen country, carry an Article 75 certificate for each Schedule 2 or 3 medicine. It covers up to 30 days. Arriving from elsewhere, bring up to 3 months with your prescription or a doctor’s letter.',
    source: 'https://www.gov.ie/en/service/5e814-travelling-into-ireland-from-schengen-countries-with-prescribed-narcotics-andor-psychotropic-substances',
    permit: 'From a Schengen country, an Article 75 certificate from your home authority',
    maxSupply: '30 days from a Schengen country, three months from elsewhere',
    documents: 'From a Schengen country, the Article 75 certificate. From elsewhere, your prescription or a doctor’s letter',
    verdict: 'limit',
    checkedAt: '2026-12-16',
  },
  PT: {
    text: 'Controlled here. You may bring up to 30 days of treatment for your own use, with a medical document showing you need it.',
    source: 'https://files.dre.pt/1s/2023/03/04500/0000200010.pdf',
    permit: false,
    maxSupply: 'Up to 30 days',
    documents: 'A medical document showing you need it',
    verdict: 'limit',
    maxDays: 30,
    checkedAt: '2026-12-15',
  },
  NL: {
    text: 'Controlled here under the Opium Act (Opiumwet). Carry it in your name, with a Schengen certificate or a medical certificate in English. A certificate from abroad often has to be legalised.',
    source: 'https://kennisbank.douane.nl/handboeken/hvgem/opiumwet/opiumwet-proces_fysiek_toezicht_en_werkzaamheden/',
    permit: false,
    documents: 'A Schengen certificate or a medical certificate in English, in your name',
    verdict: 'document',
    checkedAt: '2026-12-16',
  },
  AU: {
    text: 'Controlled here. You may bring up to a 3-month supply of medicine prescribed for you. Carry the prescription or a doctor’s letter, keep the dispensing label on, and declare it on arrival.',
    source: 'https://www.odc.gov.au/travellers/travelling-or-australia-medicines-and-medical-devices',
    permit: false,
    maxSupply: 'Up to three months',
    documents: 'Your prescription or a doctor’s letter, and the dispensing label. Declare it on arrival.',
    verdict: 'limit',
    maxDays: 90,
    checkedAt: '2026-12-16',
  },
  KR: {
    text: 'Controlled here. You need approval from Korea’s Ministry of Food and Drug Safety (MFDS) before you bring it in, whatever your nationality. Processing takes 10 days, so apply before you leave.',
    source: 'https://www.mfds.go.kr/brd/m_74/view.do?seq=43906',
    permit: true,
    documents: 'Approval from Korea’s Ministry of Food and Drug Safety (MFDS)',
    verdict: 'permit',
    checkedAt: '2026-12-16',
  },
};

// Values come from the pharmacist's rulings, each with a source and a date.
export const CARRY_DEFAULTS: CarryDefaults = carryDefaultsJson as CarryDefaults;

function withoutByDrug(r: Rule & { byDrug?: Record<string, Rule> }): Rule {
  const copy = { ...r };
  delete copy.byDrug;
  return copy;
}

/**
 * The rule for carrying this medicine into this country, and which caution it falls under.
 * A medicine that isn't sold here can still be controlled for travelers carrying their own.
 * Order: a rule for this medicine; the country's controlled rule (CONTROLLED); no rule (CONTROLLED, BANNED);
 * then the country's default (rx for RX and MIXED, otc for OTC and PHARMACY, rx for UNAVAILABLE when it
 * covers unregistered medicines); otherwise none.
 */
export function carryRuleFor(drug: Drug, code: CountryCode, entry: CountryEntry, defaults: CarryDefaults = CARRY_DEFAULTS): CarryRuleResult {
  const countryRule = CONTROLLED_RULE[code];
  const own = countryRule?.byDrug?.[drug.id];
  if (own) {
    return { rule: withoutByDrug(own), caution: entry.status === 'BANNED' || entry.status === 'CONTROLLED' ? entry.status : 'CONTROLLED', kind: 'controlled' };
  }
  if (entry.status === 'CONTROLLED') {
    return { rule: countryRule ? withoutByDrug(countryRule) : undefined, caution: 'CONTROLLED', kind: 'controlled' };
  }
  if (entry.status === 'BANNED') return { caution: 'BANNED', kind: 'controlled' };
  const d = defaults[code];
  const def =
    entry.status === 'RX' || entry.status === 'MIXED' ? d?.rx
    : entry.status === 'OTC' || entry.status === 'PHARMACY' ? d?.otc
    : entry.status === 'UNAVAILABLE' && d?.rx?.coversUnregistered === true ? d.rx
    : undefined;
  return def ? { rule: { ...def }, kind: 'default' } : { kind: 'none' };
}

/** True when the page can answer "Can you bring it?": a caution applies, or the country has a default rule. */
export function hasCarryAnswer(result: CarryRuleResult): boolean {
  return result.caution !== undefined || (result.kind === 'default' && result.rule !== undefined);
}
