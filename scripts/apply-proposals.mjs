// Writes the pharmacist's decisions from a proposal sheet into src/data/drugs.json.
//
// Usage: node scripts/apply-proposals.mjs <CC> [--drugs <path>] [--sheet <path>] [--write]
//
// Reads research/proposals/<CC>.csv (made by scripts/propose.mjs), or the file given with --sheet. Without --write this is a dry run:
// it prints what would change and writes nothing.
//
// Decision rules, per row:
//   decision empty   skipped
//   reject           skipped
//   approve          needs `brand`; status is `status`, else `suggested_status`
//   edit             needs both `brand` and `status`
//   anything else    refused
//
// `source_url` is the pharmacist's when the script left it empty (entry-rules sheets and blank sheets from
// `propose.mjs --blank`). A BANNED or CONTROLLED row with no `source_url` is refused, even when the entry already has
// a source, because applying a blank one would erase it.
//
// Writes these fields of drugs[<drugId>].countries[<CC>]: brand, status, source (source_url),
// note (the sheet's, else the current one), confidence (medium, or high if it was high), reviewed, and localName when the sheet has one.
// It never touches `verified`, `pharmacistNote`, other keys, other countries or drug-level fields.
//
// A row is refused (and the rest still run) when: the decision is not approve, edit or reject; the drug id is
// unknown or appears twice; current_brand or current_status no longer match drugs.json (the sheet is stale);
// brand or status is missing; the status is not one of the app's statuses (NO_RX is not one); the status is BANNED or
// CONTROLLED and `source_url` is blank; or `reviewed` is not YYYY-MM-DD. A blank `reviewed` on an approve or edit row
// takes today's date.
//
// Agents must not run this with --write against src/data/drugs.json. A data change needs the pharmacist's ruling.

import fs from 'node:fs';
import path from 'node:path';
import { DRUGS_PATH, ROOT, loadDrugs, saveDrugs } from './verify/lib.mjs';
import { applyProposals, formatReport, parseSheet } from './proposals/lib.mjs';

const args = process.argv.slice(2);
const write = args.includes('--write');
const valueOf = (flag) => {
  const at = args.indexOf(flag);
  return { at, value: at >= 0 ? args[at + 1] : undefined };
};
const { at: drugsAt, value: drugsArg } = valueOf('--drugs');
const { at: sheetAt, value: sheetArg } = valueOf('--sheet');
const skip = new Set([drugsAt, sheetAt].filter((i) => i >= 0).map((i) => i + 1));
const positional = args.filter((a, i) => !a.startsWith('--') && !skip.has(i));
const code = (positional[0] ?? '').toUpperCase();
if (!/^[A-Z]{2}$/.test(code) || (drugsAt >= 0 && !drugsArg) || (sheetAt >= 0 && !sheetArg)) {
  console.error('Usage: node scripts/apply-proposals.mjs <CC> [--drugs <path>] [--sheet <path>] [--write]');
  process.exit(1);
}
const drugsPath = drugsArg ? path.resolve(process.cwd(), drugsArg) : DRUGS_PATH;

const sheetPath = sheetArg ? path.resolve(process.cwd(), sheetArg) : path.join(ROOT, `research/proposals/${code}.csv`);
const shownSheet = path.relative(ROOT, sheetPath);
if (!fs.existsSync(sheetPath)) {
  console.error(`No sheet at ${shownSheet}`);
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
