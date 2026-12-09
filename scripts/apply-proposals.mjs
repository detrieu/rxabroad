// Writes the pharmacist's decisions from a proposal sheet into src/data/drugs.json.
//
// Usage: node scripts/apply-proposals.mjs <CC> [--drugs <path>] [--write]
//
// Reads research/proposals/<CC>.csv (made by scripts/propose.mjs). Without --write this is a dry run:
// it prints what would change and writes nothing.
//
// Decision rules, per row:
//   decision empty   skipped
//   reject           skipped
//   approve          needs `brand`; status is `status`, else `suggested_status`
//   edit             needs both `brand` and `status`
//   anything else    refused
//
// Writes these fields of drugs[<drugId>].countries[<CC>]: brand, status, source (source_url),
// note (the sheet's, else the current one), confidence (medium, or high if it was high), reviewed, and localName when the sheet has one.
// It never touches `verified`, `pharmacistNote`, other keys, other countries or drug-level fields.
//
// A row is refused (and the rest still run) when: the decision is not approve, edit or reject; the drug id is
// unknown or appears twice; current_brand or current_status no longer match drugs.json (the sheet is stale);
// brand or status is missing; the status is not one of the app's statuses (NO_RX is not one); or `reviewed`
// is missing or not YYYY-MM-DD.
//
// Agents must not run this with --write against src/data/drugs.json. A data change needs the pharmacist's ruling.

import fs from 'node:fs';
import path from 'node:path';
import { DRUGS_PATH, ROOT, loadDrugs, saveDrugs } from './verify/lib.mjs';
import { applyProposals, formatReport, parseSheet } from './proposals/lib.mjs';

const args = process.argv.slice(2);
const write = args.includes('--write');
const flagAt = args.indexOf('--drugs');
const drugsArg = flagAt >= 0 ? args[flagAt + 1] : undefined;
const positional = args.filter((a, i) => !a.startsWith('--') && (flagAt < 0 || i !== flagAt + 1));
const code = (positional[0] ?? '').toUpperCase();
if (!/^[A-Z]{2}$/.test(code) || (flagAt >= 0 && !drugsArg)) {
  console.error('Usage: node scripts/apply-proposals.mjs <CC> [--drugs <path>] [--write]');
  process.exit(1);
}
const drugsPath = drugsArg ? path.resolve(process.cwd(), drugsArg) : DRUGS_PATH;

const sheetPath = path.join(ROOT, `research/proposals/${code}.csv`);
if (!fs.existsSync(sheetPath)) {
  console.error(`No sheet at research/proposals/${code}.csv`);
  process.exit(1);
}

let rows;
try {
  rows = parseSheet(fs.readFileSync(sheetPath, 'utf8'));
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const drugs = loadDrugs(drugsPath);
const { drugs: next, report } = applyProposals({ rows, drugs, code });
console.log(formatReport(report, { write }));

const shown = path.relative(ROOT, drugsPath);
if (write && report.applied.length > 0) {
  saveDrugs(next, drugsPath);
  console.log(`Updated ${shown}`);
} else if (write) {
  console.log(`Nothing to write; ${shown} unchanged`);
} else {
  console.log(`(dry run; pass --write to update ${shown})`);
}
