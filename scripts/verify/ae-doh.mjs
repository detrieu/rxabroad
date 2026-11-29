// United Arab Emirates: the Abu Dhabi Department of Health drug list (Shafafiya drug coding), every product
// registered for sale with its dispensing mode. One Excel file (~23,600 products), free, no key.
// https://shafafiyaportal.doh.gov.ae/dictionary/DrugCoding/Drugs.xlsx

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { aggregateStatus, brandMatches, hasIngredient, leadingNames, norm, statusPool, unxml } from './lib.mjs';

const XLSX = 'https://shafafiyaportal.doh.gov.ae/dictionary/DrugCoding/Drugs.xlsx';

export const registry = { code: 'AE', name: 'DoH Abu Dhabi drug list (UAE)', url: 'https://www.doh.gov.ae/en/resources/drug-search-page' };
export const cannotDetect = [];
// The list covers every product registered for sale, so a medicine missing from it isn't sold here.
export const provesAbsence = true;

// Names the list uses that the shared stems in lib.mjs miss.
const ALIASES = {
  amphetamine: ['LISDEXAMFETAMINE', 'DEXTROAMPHETAMINE'],
  'insulin-regular': ['INSULIN SOLUBLE', 'INSULIN REGULAR'],
  'insulin-nph': ['INSULIN ISOPHANE'],
  'oral-rehydration-salts': ['ORS'],
};
// Creams and gels are judged on topical products only, so hydrocortisone tablets don't count for the cream.
const TOPICAL = new Set(['hydrocortisone-cream', 'diclofenac-gel', 'clotrimazole', 'antibiotic-ointment']);
const TOPICAL_FORM = /cream|ointment|gel|lotion|emulgel/i;

// Dispensing mode. "Over the counter - pharmacy" is sold off the shelf, only in pharmacies.
function legalClass(row) {
  const mode = row['Dispense Mode'].toLowerCase();
  if (/narcotic|controlled/.test(mode)) return 'CONTROLLED';
  if (mode.includes('pharmacist')) return 'PHARMACY';
  if (mode.includes('counter')) return 'OTC';
  if (mode === 'pom') return 'RX';
  return null;
}

const isWorkbook = (buf) => buf[0] === 0x50 && buf[1] === 0x4b;
let rows;

export async function open({ createClient }) {
  const client = createClient({ perSecond: 1 });
  const file = path.join(os.tmpdir(), `rxabroad-ae-${process.pid}.xlsx`);
  try {
    fs.writeFileSync(file, await client.buffer(XLSX, isWorkbook));
  } catch {
    // The server often resets Node's connections but lets curl through, so try that before giving up.
    execFileSync('curl', ['-sL', '--retry', '5', '--retry-all-errors', '--max-time', '300', '-o', file, XLSX]);
    if (!isWorkbook(fs.readFileSync(file))) throw new Error(`${XLSX}: not a workbook`);
  }
  let xml;
  try {
    // The data is on the second sheet, written with inline strings.
    xml = execFileSync('unzip', ['-p', file, 'xl/worksheets/sheet2.xml'], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  } finally {
    fs.rmSync(file, { force: true });
  }
  const table = [...xml.matchAll(/<x:row[^>]*>(.*?)<\/x:row>/gs)].map(([, r]) =>
    [...r.matchAll(/<x:c[^>]*?(?:\/>|>(?:<x:v>(.*?)<\/x:v>)?<\/x:c>)/gs)].map((m) => unxml(m[1] ?? '').trim()));
  const [header, ...body] = table;
  rows = body.map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ''])))
    .filter((r) => r.Status === 'Active' || r.Status === 'Grace');
  return { version: `${rows.length} active products` };
}

// "Insulin-Glargine (LANTUS)": the generic, sometimes followed by the brand in capitals.
const generic = (row) => row['Generic Name'];
const isSingle = (row) => !/[,+/&]| and /i.test(generic(row));
const summarise = (row) => ({ licence: row['Drug Code'], product: row['Package Name'], legal: legalClass(row) });

export async function verify({ drug, parsed, keys: baseKeys }) {
  const keys = [...baseKeys, ...(ALIASES[drug.id] ?? [])];
  const withIngredient = rows.filter((r) => hasIngredient(generic(r), keys) && (!TOPICAL.has(drug.id) || TOPICAL_FORM.test(r['Dosage Form'])));

  const brands = parsed.names.map((name) => {
    const matched = withIngredient.filter((r) => brandMatches(r['Package Name'], name) || norm(generic(r)).includes(`(${norm(name)})`) || norm(generic(r)).endsWith(` ${norm(name)}`));
    if (matched.length) return { name, id: matched[0]['Drug Code'], url: registry.url, confirmed: true, note: null, matched: matched[0]['Package Name'], rows: matched };
    const listed = leadingNames(withIngredient.filter(isSingle).map((r) => r['Package Name']));
    return { name, id: null, url: null, confirmed: false, rows: [], note: `not on the DoH list${listed.length ? ` (for this ingredient it lists ${listed.join(', ')})` : ''}` };
  });

  const scoped = parsed.kind === 'brand' ? brands.flatMap((b) => b.rows) : withIngredient;
  const pool = statusPool(drug, scoped, isSingle);
  const tally = {};
  for (const r of pool) tally[r['Dispense Mode'] || 'unknown'] = (tally[r['Dispense Mode'] || 'unknown'] ?? 0) + 1;

  return {
    ingredient: {
      registered: withIngredient.length > 0, id: withIngredient[0]?.['Drug Code'] ?? null, url: registry.url,
      registeredProducts: withIngredient.length, searched: keys.join(', '),
    },
    brands: brands.map(({ rows: matched, ...b }) => ({ ...b, products: matched.slice(0, 6).map(summarise) })),
    registryStatus: aggregateStatus(pool.map(legalClass)),
    statusEvidence: pool.length ? { source: 'DoH dispense mode', products: tally } : null,
    flags: [],
  };
}
