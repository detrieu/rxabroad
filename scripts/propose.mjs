// Drafts a review sheet from a country's official medicines registry, for the pharmacist to mark
// approve, edit or reject. scripts/apply-proposals.mjs then writes the approved rows to drugs.json.
//
// Usage: node scripts/propose.mjs <CC> [drugId] [--candidates] [--all] [--new] [--blank] [--force]
//
// Scope:
//   default       drugs whose entry for <CC> is missing, UNCONFIRMED or low confidence
//   <drugId>      only that drug (it must be in scope, else the script stops)
//   --all         every drug, whatever its entry says
//   --candidates  also drugs marked `hidden` in drugs.json (new medicines not yet on the site)
//   --new         only drugs marked `hidden`, whatever their entry for <CC> says (implies --candidates)
//   --blank       an empty sheet for a full country: no registry call (see "blank" below)
//
//   --force       replace the sheet even when it holds the pharmacist's marks. Without it, a sheet with a
//                 decision, brand, status, note or reviewed cell filled in (or one that can't be read) is never replaced.
//                 In a blank or entry-rules sheet, a filled source_url protects it too.
//
// Three modes:
//   registry      the country has a registry adapter with discover() (US, CA, GB, IE, AU, ES and IT so far). This calls the registry,
//                 so only a person runs it, never an agent.
//   entry-rules   the country is `kind: 'entry-rules'` in src/data/countries.ts. It makes no outside call, so an
//                 agent may run it. Default scope is a missing or UNCONFIRMED entry (low confidence doesn't count).
//                 Rows have no registry columns, and `brand` is prefilled as "Not known", which shows as "Local brand
//                 not checked yet". That prefilled value is not a mark. The pharmacist fills `status` from the
//                 national law, plus `source_url` (the law or official page) and `reviewed`.
//   blank         `--blank` on any full country, including those with discover(). It makes no outside call, so an agent may run
//                 it. Rows have no registry columns and an empty `brand`. The pharmacist fills `brand`, `status`,
//                 `source_url` and `reviewed`. Use it with --new to draft the hidden medicines for a country.
//                 In an entry-rules country --blank changes nothing.
//
// A filled `source_url` counts as a mark in a blank or entry-rules sheet, where the pharmacist fills it. In a
// registry sheet this script fills it, so it is not a mark there.
//
// Writes research/proposals/<CC>.csv, replacing a sheet with no marks on it. The output is deterministic:
// same registry answers and same day give the same bytes.
//
// Columns (the pharmacist fills the last five, and source_url in blank and entry-rules sheets; everything else is filled in by this script):
//   drugId, generic         the medicine
//   current_brand/_status/_confidence   what drugs.json says now; apply-proposals refuses the row if it has changed since
//   candidate_brands        names the registry lists most for this ingredient, for context
//   registry_status         the legal class the registry shows
//   suggested_status        starts as registry_status; used when `status` is left blank on an approve. Blank when the
//                           registry can't settle the status (a possible controlled medicine, no behind-the-counter
//                           class, no products), so `status` must be filled in
//   local_name              the ingredient's name in the country's language
//   source_url              the registry page to cite as the entry's source
//   discovered              the date this sheet was drafted
//   decision                approve, edit or reject (pharmacist)
//   brand                   (pharmacist) what to say at the counter. Holds only a name: a local brand, or
//                           Sold generic as "…". Reasons go in `note`, and the legal position in `status`.
//   status                  (pharmacist) OTC, RX, MIXED, PHARMACY, CONTROLLED, BANNED, UNCONFIRMED or UNAVAILABLE
//   note                    (pharmacist) shown to the traveler; blank keeps the current note
//   reviewed                (pharmacist) the date of the ruling, YYYY-MM-DD
//
// registry_status can be NO_RX (not prescription-only; the registry can't tell shelf from counter) or blank.
// apply-proposals refuses those rows unless `status` is filled in.

import fs from 'node:fs';
import path from 'node:path';
import { ADAPTERS, ROOT, createClient, loadAdapter, loadDrugs } from './verify/lib.mjs';
import { loadTs } from './load-ts.mjs';
import { hasDiscover, localToday, markedRows, proposeRows, toCsv } from './proposals/lib.mjs';

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith('--'));
const code = (positional[0] ?? '').toUpperCase();
const drugId = positional[1];
const all = args.includes('--all');
const newOnly = args.includes('--new');
const blank = args.includes('--blank');
const candidates = args.includes('--candidates') || newOnly;
const force = args.includes('--force');

const { COUNTRIES } = await loadTs('src/data/countries.ts');
const country = COUNTRIES.find((c) => c.code === code);
const entryRules = country?.kind === 'entry-rules';

let adapter = null;
if (blank && country && !entryRules) {
  // No registry call: skip the adapter checks.
} else if (!entryRules) {
  if (!ADAPTERS[code]) {
    const codes = [...Object.keys(ADAPTERS), ...COUNTRIES.filter((c) => c.kind === 'entry-rules').map((c) => c.code)];
    console.error(`Usage: node scripts/propose.mjs <${codes.join('|')}> [drugId] [--candidates] [--all] [--new] [--blank] [--force]`);
    process.exit(1);
  }
  adapter = await loadAdapter(code);
  if (!hasDiscover(adapter)) {
    console.error(`${code}: the ${adapter.registry.name} adapter has no discover() yet, so there is nothing to propose. Only US, CA, GB, IE, AU, ES and IT have one. Pass --blank to draft an empty sheet instead.`);
    process.exit(2);
  }
}

const drugs = loadDrugs();
if (drugId && !drugs.some((d) => d.id === drugId)) {
  console.error(`Unknown drug id "${drugId}"`);
  process.exit(1);
}

const dir = path.join(ROOT, 'research/proposals');
const sheet = path.join(dir, `${code}.csv`);
if (!force && fs.existsSync(sheet)) {
  let marked;
  try {
    marked = markedRows(fs.readFileSync(sheet, 'utf8'), { entryRules });
  } catch {
    marked = 'some'; // unreadable: treated as marked
  }
  if (marked !== 0) {
    console.error(`research/proposals/${code}.csv has the pharmacist's marks on ${marked} rows. Apply or move it first, or pass --force to replace it.`);
    process.exit(1);
  }
}

if (adapter) await adapter.open({ createClient });
const today = localToday();
const { rows, notes, outOfScope } = await proposeRows({ adapter, drugs, code, drugId, all, candidates, today, entryRules, newOnly, blank });
if (outOfScope) {
  console.error(
    newOnly
      ? `${drugId} is not a hidden drug, so --new leaves it out.`
      : `${drugId} is out of scope for ${code}: pass --all, or --candidates for a hidden drug.`,
  );
  process.exit(1);
}
for (const n of notes) console.error(`  ${n.drugId}: ${n.note}`);

fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(sheet, toCsv(rows));
console.log(`Wrote research/proposals/${code}.csv (${rows.length} rows)`);
