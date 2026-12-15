// Writes the pharmacist's decisions from the carry-rules sheet into src/data/carry-defaults.json.
//
// Usage: node scripts/apply-carry-proposals.mjs [--sheet <path>] [--defaults <path>] [--write]
//
// Reads research/carry-proposals.csv, or the file given with --sheet. Without --write this is a dry run:
// it prints what would change and writes nothing. --defaults names another defaults file (for tests).
//
// Decision rules, per row:
//   decision empty   skipped
//   reject           skipped
//   approve / edit   the cells are the pharmacist's; both write the same way
//   anything else    refused
//
// Writes these fields of CARRY_DEFAULTS[<country>][rx|otc], replacing that rule whole and leaving the country's other rule alone:
// text, verdict, maxDays, applyDaysBefore, coversUnregistered, source, checkedAt, reviewed. Empty cells are left out.
// `reviewed` is today's date when the cell is empty. The rating, quote and openPoints columns are never written.
//
// A row is refused (and the rest still run) when: the decision is not approve, edit or reject; the country is not one
// of the app's countries; the rule is not rx, otc or controlled; the country and rule appear twice among marked rows;
// text is empty; source is empty or not an https URL; verdict is not allowed, limit, document, permit or banned;
// maxDays or applyDaysBefore is not a positive whole number; coversUnregistered is not yes or no; checkedAt is
// missing or not YYYY-MM-DD; or reviewed is not YYYY-MM-DD.
//
// Controlled rows are listed, never written: they go in CONTROLLED_RULE in src/data/carry-rules.ts by hand.
//
// Agents must not run this with --write against src/data/carry-defaults.json. A data change needs the pharmacist's ruling.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadTs } from './load-ts.mjs';
import { localToday, parseSheet } from './proposals/lib.mjs';
import { CARRY_COLUMNS, applyCarryProposals, formatCarryReport, serializeDefaults } from './carry-proposals/lib.mjs';

const args = process.argv.slice(2);
const write = args.includes('--write');
const valueOf = (flag) => {
  const at = args.indexOf(flag);
  return { at, value: at >= 0 ? args[at + 1] : undefined };
};
const { at: sheetAt, value: sheetArg } = valueOf('--sheet');
const { at: defaultsAt, value: defaultsArg } = valueOf('--defaults');
if ((sheetAt >= 0 && !sheetArg) || (defaultsAt >= 0 && !defaultsArg)) {
  console.error('Usage: node scripts/apply-carry-proposals.mjs [--sheet <path>] [--defaults <path>] [--write]');
  process.exit(1);
}
const defaultsPath = defaultsArg ? path.resolve(process.cwd(), defaultsArg) : path.join(ROOT, 'src/data/carry-defaults.json');
const sheetPath = sheetArg ? path.resolve(process.cwd(), sheetArg) : path.join(ROOT, 'research/carry-proposals.csv');
const shownSheet = path.relative(ROOT, sheetPath);
if (!fs.existsSync(sheetPath)) {
  console.error(`No sheet at ${shownSheet}`);
  process.exit(1);
}

let rows;
try {
  rows = parseSheet(fs.readFileSync(sheetPath, 'utf8'), CARRY_COLUMNS);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const codes = (await loadTs('src/data/countries.ts')).COUNTRIES.map((c) => c.code);
const defaults = JSON.parse(fs.readFileSync(defaultsPath, 'utf8'));
const { defaults: next, report } = applyCarryProposals({ rows, defaults, codes, today: localToday() });
console.log(formatCarryReport(report, { write }));

const shown = path.relative(ROOT, defaultsPath);
if (write && report.applied.length > 0) {
  fs.writeFileSync(defaultsPath, serializeDefaults(next));
  console.log(`Updated ${shown}`);
} else if (write) {
  console.log(`Nothing to write; ${shown} unchanged`);
} else {
  console.log(`(dry run; pass --write to update ${shown})`);
}
