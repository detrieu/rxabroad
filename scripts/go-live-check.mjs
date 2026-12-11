// Checks whether a hidden country is ready to show on the site. Read-only, no network, so an agent may run it.
//
// Usage: node scripts/go-live-check.mjs <CC>
//
// Every country needs ruled carry rules (a source and a checkedAt date on the Rx default, the OTC default, and the
// controlled rule when any entry is CONTROLLED). An entry-rules country also needs every medicine ruled: a status
// other than UNCONFIRMED, a source and a reviewed date. A full country needs its banned and controlled entries
// sourced and 90% of its medicines ruled with a source.
//
// Exit codes: 0 all criteria pass, 1 a criterion fails, 2 usage error or unknown country code.
//
// Passing doesn't change anything. Going live is a manual step: set `hidden: false` in src/data/countries.ts.

import { loadDrugs } from './verify/lib.mjs';
import { loadTs } from './load-ts.mjs';
import { formatGoLive, goLiveCheck } from './go-live/lib.mjs';

const code = (process.argv[2] ?? '').toUpperCase();
const { COUNTRIES } = await loadTs('src/data/countries.ts');
const country = COUNTRIES.find((c) => c.code === code);
if (!country) {
  console.error(`Usage: node scripts/go-live-check.mjs <${COUNTRIES.map((c) => c.code).join('|')}>`);
  process.exit(2);
}

const { CARRY_DEFAULTS, CONTROLLED_RULE } = await loadTs('src/data/carry-rules.ts');
const result = goLiveCheck({ country, drugs: loadDrugs(), carryDefaults: CARRY_DEFAULTS, controlledRule: CONTROLLED_RULE });
console.log(formatGoLive(country, result));
process.exit(result.pass ? 0 : 1);
