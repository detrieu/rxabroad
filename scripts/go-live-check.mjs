// Checks whether a hidden country or a hidden medicine is ready to show on the site. Read-only, no network, so an
// agent may run it.
//
// Usage: node scripts/go-live-check.mjs <CC>
//        node scripts/go-live-check.mjs --drug <id>
//
// Every country needs ruled carry rules (a source and a checkedAt date on the Rx default, the OTC default, and the
// controlled rule when any entry is CONTROLLED). An entry-rules country also needs every medicine ruled: a status
// other than UNCONFIRMED, a source and a reviewed date. A full country needs its banned and controlled entries
// sourced and 90% of its medicines ruled with a source.
//
// A medicine (--drug) is checked against the shown countries only. It needs an entry in every one, every BANNED or
// CONTROLLED entry sourced, and 90% of the countries ruled (a status other than UNCONFIRMED, with a source). A NOTE
// line lists shown countries where the entry is CONTROLLED but there is no carry rule for the medicine. It never
// changes the result.
//
// Exit codes: 0 all criteria pass, 1 a criterion fails, 2 usage error or unknown country code or medicine id.
//
// Passing doesn't change anything. Going live is a manual step: set `hidden: false` in src/data/countries.ts, or
// remove `hidden` from the medicine in src/data/drugs.json.

import { loadDrugs } from './verify/lib.mjs';
import { loadTs } from './load-ts.mjs';
import { formatGoLive, formatGoLiveDrug, goLiveCheck, goLiveCheckDrug } from './go-live/lib.mjs';

const { COUNTRIES } = await loadTs('src/data/countries.ts');

if (process.argv[2] === '--drug') {
  const drugs = loadDrugs();
  const drug = process.argv.length === 4 ? drugs.find((d) => d.id === process.argv[3]) : undefined;
  if (!drug) {
    console.error('Usage: node scripts/go-live-check.mjs --drug <id>');
    process.exit(2);
  }
  const { CONTROLLED_RULE } = await loadTs('src/data/carry-rules.ts');
  const result = goLiveCheckDrug({ drug, countries: COUNTRIES, controlledRule: CONTROLLED_RULE });
  console.log(formatGoLiveDrug(drug, result));
  process.exit(result.pass ? 0 : 1);
}

const code = (process.argv[2] ?? '').toUpperCase();
const country = COUNTRIES.find((c) => c.code === code);
if (!country) {
  console.error(`Usage: node scripts/go-live-check.mjs <${COUNTRIES.map((c) => c.code).join('|')}>`);
  process.exit(2);
}

const { CARRY_DEFAULTS, CONTROLLED_RULE } = await loadTs('src/data/carry-rules.ts');
const result = goLiveCheck({ country, drugs: loadDrugs(), carryDefaults: CARRY_DEFAULTS, controlledRule: CONTROLLED_RULE });
console.log(formatGoLive(country, result));
process.exit(result.pass ? 0 : 1);
