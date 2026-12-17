// Ranks countries from most to least confident and lists every entry per country,
// strongest evidence first. Writes research/confidence-by-country.md, and the worksheet
// research/proposals/unsourced-high.csv (high-confidence entries with no source).
//
// Usage: node scripts/confidence-report.mjs
//
// Source tiers (by domain). Unknown domains default to tier 3; when unsure, a domain
// is placed in the LOWER tier on purpose.
//   1 official      — regulators, health ministries, government/embassy guidance
//   2 professional  — professional drug references, manufacturer pages, medical literature
//   3 secondary     — retailers, general drug sites, encyclopedias, news, blogs, travel sites

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSheet, toCsv } from './proposals/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRUGS = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/drugs.json'), 'utf8')).filter((d) => !d.hidden);
const COUNTRY_NAMES = {
  US: 'United States', GB: 'United Kingdom', CA: 'Canada', DE: 'Germany', FR: 'France', MX: 'Mexico',
  IN: 'India', ET: 'Ethiopia', JP: 'Japan', VN: 'Vietnam', SG: 'Singapore', MA: 'Morocco', PT: 'Portugal', TR: 'Türkiye',
  IT: 'Italy', ES: 'Spain', NL: 'Netherlands', IE: 'Ireland', AU: 'Australia', KR: 'South Korea', AE: 'United Arab Emirates',
};

export const UNSOURCED_COLUMNS = ['country', 'drug', 'brand', 'status', 'source', 'decision'];

export const TIER_1 = [
  'health-products.canada.ca', 'ndf.gov.sg', 'infarmed.pt', 'base-donnees-publique.medicaments.gouv.fr',
  'ansm.sante.fr', 'has-sante.fr', 'us.emb-japan.go.jp', 'info.pmda.go.jp', 'gob.mx', 'efda.gov.et',
  'ema.europa.eu', 'fda.gov', 'hweclinicalguidance.nhs.uk',
  // registries checked by scripts/verify
  'nlm.nih.gov', 'data.gov.sg', 'mhra.gov.uk', 'isd.digital.nhs.uk', 'mhlw.go.jp', 'bfarm.de', 'cofepris.gob.mx', 'aemps.es', 'aifa.gov.it',
  'dav.gov.vn', 'ammps.gov.ma', 'titck.gov.tr', 'doh.gov.ae', 'hpra.ie', 'geneesmiddeleninformatiebank.nl', 'mfds.go.kr',
  'healthterminologies.gov.au', 'legislation.gov.au',
];
export const TIER_2 = [
  'medicines.org.uk', 'gelbe-liste.de', 'vidal.fr', 'mims.com', 'vademecum.es', 'flexikon.doccheck.com',
  'rad-ar.or.jp', 'medical.nikkeibp.co.jp', 'deutsche-apotheker-zeitung.de',
  'pubmed.ncbi.nlm.nih.gov', 'pmc.ncbi.nlm.nih.gov', 'ncbi.nlm.nih.gov', 'annalsofoncology.org',
  // manufacturers / marketing-authorisation holders
  'eisai.com', 'sumitomo-pharma.com', 'organonpro.com', 'medice.com', 'ssp.co.jp', 'catalog-taisho.com',
  'flunase.jp', 'pfizer.pt', 'ben-u-ron.pt', 'loranopro.de', 'pyrocalmcontrol.co.uk',
];

export function sourceTier(source) {
  if (!source) return 0;
  let host;
  try { host = new URL(source).hostname.replace(/^www\./, ''); } catch { return 3; }
  const match = (list) => list.some((d) => host === d || host.endsWith('.' + d));
  return match(TIER_1) ? 1 : match(TIER_2) ? 2 : 3;
}

const CONF_RANK = { high: 0, medium: 1, low: 2 };
const TIER_RANK = { 1: 0, 2: 1, 3: 2, 0: 3 };
const RISKY = new Set(['BANNED', 'CONTROLLED']);

const rows = [];
for (const d of DRUGS) {
  for (const [code, e] of Object.entries(d.countries)) {
    // An entry confirmed by scripts/verify cites the registry record when it has no hand-picked source.
    const source = e.source ?? e.verified?.url ?? null;
    rows.push({ code, drug: d.generic, id: d.id, ...e, source, tier: sourceTier(source) });
  }
}

const countries = Object.keys(COUNTRY_NAMES).map((code) => {
  const list = rows.filter((r) => r.code === code);
  const n = list.length;
  const count = (f) => list.filter(f).length;
  const high = count((r) => r.confidence === 'high');
  const medium = count((r) => r.confidence === 'medium');
  const low = count((r) => r.confidence === 'low');
  return {
    code, name: COUNTRY_NAMES[code], n, high, medium, low,
    // Confidence score: high = 1, medium = 0.5, low = 0, averaged → 0–100.
    score: Math.round(((high + medium * 0.5) / n) * 100),
    t1: count((r) => r.tier === 1), t2: count((r) => r.tier === 2), t3: count((r) => r.tier === 3),
    unsourced: count((r) => r.tier === 0),
    highUnsourced: count((r) => r.confidence === 'high' && r.tier === 0),
    verified: count((r) => r.verified),
    risky: count((r) => RISKY.has(r.status)),
    riskyWeak: count((r) => RISKY.has(r.status) && (r.tier === 0 || r.tier === 3)),
    list: list.sort(
      (a, b) => CONF_RANK[a.confidence] - CONF_RANK[b.confidence] || TIER_RANK[a.tier] - TIER_RANK[b.tier] || a.drug.localeCompare(b.drug),
    ),
  };
}).sort((a, b) => b.score - a.score || (b.t1 + b.t2) - (a.t1 + a.t2));

// ---- Markdown report ----
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const totals = countries.reduce((t, c) => {
  for (const k of ['n', 'high', 'medium', 'low', 't1', 't2', 't3', 'unsourced', 'highUnsourced', 'verified', 'risky', 'riskyWeak']) t[k] = (t[k] ?? 0) + c[k];
  return t;
}, {});

let md = `# Confidence by country

Generated by \`scripts/confidence-report.mjs\` from \`src/data/drugs.json\` — re-run after data changes.

**Confidence score** = average of entry confidence (high = 1, medium = 0.5, low = 0), as a percentage.
**Source tiers:** T1 official (regulator, ministry, embassy) · T2 professional (drug reference, manufacturer,
literature) · T3 secondary (retailer, general site, encyclopedia, blog). The confidence labels were set by hand
when the data was researched; the tiers show how much evidence actually backs them.
**Verified** counts entries that \`scripts/verify/run.mjs\` confirmed against the country's official registry.

## Ranking (most → least confident)

| # | Country | Score | High | Med | Low | T1 | T2 | T3 | No source | High w/o source | Verified | Controlled/banned | …with weak/no source |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${countries.map((c, i) => `| ${i + 1} | ${c.code} ${c.name} | ${c.score} | ${c.high} | ${c.medium} | ${c.low} | ${c.t1} | ${c.t2} | ${c.t3} | ${c.unsourced} | ${c.highUnsourced} | ${c.verified} | ${c.risky} | ${c.riskyWeak} |`).join('\n')}
| | **All** | ${Math.round(((totals.high + totals.medium * 0.5) / totals.n) * 100)} | ${totals.high} | ${totals.medium} | ${totals.low} | ${totals.t1} | ${totals.t2} | ${totals.t3} | ${totals.unsourced} | ${totals.highUnsourced} | ${totals.verified} | ${totals.risky} | ${totals.riskyWeak} |

`;

for (const [i, c] of countries.entries()) {
  md += `## ${i + 1}. ${c.name} (${c.code}) — score ${c.score}\n\n`;
  md += `${c.high} high · ${c.medium} medium · ${c.low} low · sources: ${c.t1} official, ${c.t2} professional, ${c.t3} secondary, ${c.unsourced} none · ${c.verified} registry-verified\n\n`;
  md += `| Confidence | Medicine | Sold as | Status | Source |\n|---|---|---|---|---|\n`;
  for (const r of c.list) {
    const src = r.source ? `T${r.tier} [${new URL(r.source).hostname.replace(/^www\./, '')}](${r.source})` : '—';
    md += `| ${r.confidence}${r.verified ? ' ✓' : ''} | ${esc(r.drug)} | ${esc(r.brand)} | ${r.status}${RISKY.has(r.status) ? ' ⚠' : ''} | ${src} |\n`;
  }
  md += '\n';
}

const out = path.join(ROOT, 'research/confidence-by-country.md');
fs.writeFileSync(out, md);

// ---- Console summary ----
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
console.log(`${pad('#', 3)}${pad('Country', 18)}${lpad('Score', 6)}${lpad('High', 6)}${lpad('Med', 5)}${lpad('Low', 5)}${lpad('T1', 5)}${lpad('T2', 5)}${lpad('T3', 5)}${lpad('None', 6)}${lpad('Hi∅src', 8)}${lpad('Risky', 7)}${lpad('Rsk∅', 6)}`);
for (const [i, c] of countries.entries()) {
  console.log(`${pad(i + 1, 3)}${pad(`${c.code} ${c.name}`, 18)}${lpad(c.score, 6)}${lpad(c.high, 6)}${lpad(c.medium, 5)}${lpad(c.low, 5)}${lpad(c.t1, 5)}${lpad(c.t2, 5)}${lpad(c.t3, 5)}${lpad(c.unsourced, 6)}${lpad(c.highUnsourced, 8)}${lpad(c.risky, 7)}${lpad(c.riskyWeak, 6)}`);
}
console.log(`\nTiers: ${totals.t1} official, ${totals.t2} professional, ${totals.t3} secondary, ${totals.unsourced} unsourced (of ${totals.n})`);
console.log(`Wrote ${path.relative(ROOT, out)}`);

// ---- Unsourced sheet: high-confidence entries with no source, for the pharmacist to fill in ----
const unsourced = rows
  .filter((r) => r.code in COUNTRY_NAMES && r.confidence === 'high' && r.tier === 0)
  .map((r) => ({ country: r.code, drug: r.id, brand: r.brand, status: r.status, source: '', decision: '' }))
  .sort((a, b) => (a.country < b.country ? -1 : a.country > b.country ? 1 : a.drug < b.drug ? -1 : a.drug > b.drug ? 1 : 0));
const sheetDir = path.join(ROOT, 'research/proposals');
const sheet = path.join(sheetDir, 'unsourced-high.csv');
let marked = false;
if (fs.existsSync(sheet)) {
  try {
    marked = parseSheet(fs.readFileSync(sheet, 'utf8'), UNSOURCED_COLUMNS).some((r) => r.source.trim() !== '' || r.decision.trim() !== '');
  } catch {
    marked = true; // unreadable: treated as marked
  }
}
if (marked) {
  console.log("research/proposals/unsourced-high.csv has the pharmacist's marks. Move it first to regenerate it.");
} else {
  fs.mkdirSync(sheetDir, { recursive: true });
  fs.writeFileSync(sheet, toCsv(unsourced, UNSOURCED_COLUMNS));
  console.log(`Wrote ${path.relative(ROOT, sheet)} (${unsourced.length} rows)`);
}
