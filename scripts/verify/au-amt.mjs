// Australia, from two official sources, since the register itself (the TGA's ARTG) refuses scripted access:
//   - Products: the Australian Medicines Terminology (AMT), every brand on the Australian market with its
//     ingredients, read through CSIRO's public FHIR terminology server. Free, no key.
//     https://r4.ontoserver.csiro.au/fhir
//   - Legal status: the Poisons Standard (SUSMP), which sets each substance's schedule (2 pharmacy,
//     3 pharmacist only, 4 prescription, 8 controlled). Read from its index, in the edition currently in force
//     on the Federal Register of Legislation. https://www.legislation.gov.au
// The index says which schedules a substance appears in, not which strength falls under which, so a
// medicine sold at several levels reads as MIXED.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { aggregateStatus, brandMatches, leadingNames, primaryIngredient, unxml } from './lib.mjs';

const FHIR = 'https://r4.ontoserver.csiro.au/fhir/ValueSet/$expand';
const TPUU_REFSET = '929360031000036100'; // AMT trade product unit of use: one brand, form and strength
const SUBSTANCE = '105590001';
const IS_MODIFICATION_OF = '738774007'; // a salt or ester of the substance
const LEGISLATION = 'https://api.prod.legislation.gov.au/v1';
// Any edition of the Poisons Standard. The check follows "repealed by" links from it to the one in force.
const SUSMP_SEED = 'F2026L01327';

export const registry = { code: 'AU', name: 'Australian Medicines Terminology and Poisons Standard', url: 'https://www.healthterminologies.gov.au/' };
export const cannotDetect = [];
// The AMT lists every medicine on the Australian market, so finding nothing proves it isn't sold.
export const provesAbsence = true;

// AMT's name for the substance, where it isn't the first part of our generic name.
const AMT_NAME = {
  albuterol: 'salbutamol', amphetamine: 'lisdexamfetamine', 'polyethylene-glycol': 'macrogol-3350',
  epinephrine: 'adrenaline (epinephrine)', scopolamine: 'hyoscine hydrobromide', 'insulin-regular': 'insulin neutral human',
  'insulin-nph': 'insulin isophane human', aspirin: 'aspirin', 'diclofenac-gel': 'diclofenac', simeticone: 'simethicone', meclozine: 'meclizine',
  'antibiotic-ointment': 'bacitracin', 'atovaquone-proguanil': 'atovaquone', 'oral-rehydration-salts': 'sodium chloride',
};
// The Poisons Standard's index entry, where it differs from AMT's name.
const SUSMP_NAME = {
  amphetamine: 'LISDEXAMFETAMINE', 'polyethylene-glycol': 'MACROGOLS', epinephrine: 'ADRENALINE', scopolamine: 'HYOSCINE',
  'insulin-regular': 'INSULINS', 'insulin-nph': 'INSULINS', 'insulin-lispro': 'INSULINS', 'insulin-aspart': 'INSULINS',
  'insulin-detemir': 'INSULINS', simeticone: 'SIMETICONE', meclozine: 'MECLOZINE',
  levothyroxine: 'THYROXINE',
};
// Medicines checked to have no entry in the Poisons Standard at all, so on general sale. Any other medicine
// missing from the index is reported as unknown rather than assumed unscheduled.
const UNSCHEDULED = new Set(['calcium-carbonate', 'simeticone', 'oral-rehydration-salts']);
const SCHEDULE_CLASS = { 2: 'OTC', 3: 'PHARMACY', 4: 'RX', 8: 'CONTROLLED' };

let client;
let schedules; // substance name (upper case) → schedule numbers
let susmpTitle;

const isDocx = (buf) => buf[0] === 0x50 && buf[1] === 0x4b;

async function currentSusmp() {
  let id = SUSMP_SEED;
  for (let hops = 0; hops < 20; hops++) {
    const title = await client.json(`${LEGISLATION}/titles('${id}')`);
    const next = title.statusHistory?.flatMap((s) => s.reasons ?? []).find((r) => r.affect === 'Repeal')?.affectedByTitle?.titleId;
    if (title.isInForce || !next) return title;
    id = next;
  }
  throw new Error('Could not find the Poisons Standard in force');
}

async function loadSchedules() {
  const title = await currentSusmp();
  const docs = await client.json(`${LEGISLATION}/Documents?$filter=titleId eq '${title.id}'`);
  const doc = docs.value.find((d) => d.type === 'Primary' && d.format === 'Word');
  if (!doc) throw new Error(`${title.id}: no Word document`);
  const day = doc.start.slice(0, 10);
  const key = `titleid='${doc.titleId}',start=${day},retrospectivestart=${doc.retrospectiveStart.slice(0, 10)},rectificationversionnumber=${doc.rectificationVersionNumber},type='Primary',uniqueTypeNumber=${doc.uniqueTypeNumber},volumeNumber=${doc.volumeNumber},format='Word'`;
  const buf = await client.buffer(`${LEGISLATION}/documents(${key})`, isDocx);
  const file = path.join(os.tmpdir(), `rxabroad-au-${process.pid}.docx`);
  fs.writeFileSync(file, buf);
  let xml;
  try {
    xml = execFileSync('unzip', ['-p', file, 'word/document.xml'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  } finally {
    fs.rmSync(file, { force: true });
  }
  const paras = [...xml.matchAll(/<w:p[ >].*?<\/w:p>/gs)]
    .map(([p]) => unxml([...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('')).replace(/ /g, ' ').trim())
    .filter(Boolean);
  // The index at the end lists each substance on one line and its schedules and appendices on the next.
  const start = paras.lastIndexOf('INDEX') >= 0 ? paras.lastIndexOf('INDEX') : paras.findLastIndex((p) => /^index$/i.test(p));
  const map = new Map();
  for (let i = start + 1; i < paras.length - 1; i++) {
    const [name, refs] = [paras[i], paras[i + 1]];
    if (!/^(Schedule|Appendix)/.test(refs) || /^(Schedule|Appendix)/.test(name)) continue;
    map.set(name.split('cross reference')[0].trim().toUpperCase(), [...refs.matchAll(/Schedule (\d+)/g)].map((m) => Number(m[1])));
  }
  if (map.size < 1000) throw new Error(`${title.id}: index has only ${map.size} entries; has the layout changed?`);
  return { title, map };
}

export async function open({ createClient }) {
  client = createClient({ perSecond: 2 });
  const { title, map } = await loadSchedules();
  schedules = map;
  susmpTitle = title;
  return { version: `${title.name} (${title.id}), ${map.size} index entries` };
}

async function expand(ecl, params = {}) {
  const q = new URLSearchParams({ url: `http://snomed.info/sct?fhir_vs=ecl/${ecl}`, count: '2000', ...params });
  const r = await client.json(`${FHIR}?${q}`);
  return r?.expansion?.contains ?? [];
}

const amtName = (drug) => AMT_NAME[drug.id] ?? primaryIngredient(drug).toLowerCase();

export async function verify({ drug, parsed }) {
  const name = amtName(drug);
  const substance = (await expand(`< ${SUBSTANCE}`, { filter: name, count: '20' })).find((c) => c.display.toLowerCase() === name);
  const products = substance
    ? await expand(`^${TPUU_REFSET} : * = (${substance.code} OR (< ${SUBSTANCE} : ${IS_MODIFICATION_OF} = ${substance.code}))`)
    : [];

  const brands = parsed.names.map((brand) => {
    const matched = products.filter((p) => brandMatches(p.display, brand));
    if (matched.length) return { name: brand, id: matched[0].code, url: registry.url, confirmed: true, note: null, matched: matched[0].display, products: matched.slice(0, 6).map((p) => p.display) };
    const listed = leadingNames(products.map((p) => p.display));
    return { name: brand, id: null, url: null, confirmed: false, note: `not in the AMT${listed.length ? ` (for this ingredient it lists ${listed.join(', ')})` : ''}`, products: [] };
  });

  // Schedules 5 to 7 and 10 are for chemicals and poisons, not medicines sold to people.
  const listed = schedules.get(SUSMP_NAME[drug.id] ?? name.toUpperCase());
  const medicineSchedules = listed?.filter((s) => SCHEDULE_CLASS[s]) ?? [];
  const registryStatus = !listed
    ? (UNSCHEDULED.has(drug.id) ? 'OTC' : null)
    : medicineSchedules.length ? aggregateStatus(medicineSchedules.map((s) => SCHEDULE_CLASS[s])) : null;

  return {
    ingredient: {
      registered: products.length > 0, id: substance?.code ?? null, url: registry.url,
      registeredProducts: products.length, searched: name,
    },
    brands,
    registryStatus,
    statusEvidence: { source: `${susmpTitle.name} index`, schedules: listed ?? 'unscheduled' },
    flags: substance ? [] : [`No AMT substance named "${name}"`],
  };
}
