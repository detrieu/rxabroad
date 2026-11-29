// Ireland: the Health Products Regulatory Authority's list of authorised human medicines, national and EU-wide.
// One XML file (~10,300 products), republished daily. Free, no key.
// https://www.hpra.ie/img/uploaded/swedocuments/latestHMlist.xml

import { aggregateStatus, brandMatches, hasIngredient, leadingNames, statusPool, unxml } from './lib.mjs';

const XML = 'https://www.hpra.ie/img/uploaded/swedocuments/latestHMlist.xml';

export const registry = { code: 'IE', name: 'HPRA authorised medicines list (Ireland)', url: 'https://www.hpra.ie/find-a-medicine' };
export const cannotDetect = [];
// Every medicine authorised for Ireland is on the list, so finding nothing proves it isn't sold.
export const provesAbsence = true;

// Names on the list the shared stems in lib.mjs miss.
const ALIASES = { amphetamine: ['LISDEXAMFETAMINE'] };

// Controlled drugs carry a supply comment naming their Misuse of Drugs schedule. Schedule 5 covers low-dose
// exempt products (codeine combinations bought at the counter), so it doesn't count.
function legalClass(p) {
  const schedule = p.comment.match(/schedule (\d)/i)?.[1];
  if (schedule && '234'.includes(schedule)) return 'CONTROLLED';
  if (p.dispensing.startsWith('Product not subject to medical prescription')) {
    return p.supply.includes('non-pharmacy') ? 'OTC' : 'PHARMACY';
  }
  return p.dispensing ? 'RX' : null;
}

let products;

export async function open({ createClient }) {
  const client = createClient({ perSecond: 1 });
  const xml = await client.text(XML);
  const tag = (block, name) => unxml(block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '').trim();
  products = [...xml.matchAll(/<Product>([\s\S]*?)<\/Product>/g)].map(([, b]) => ({
    name: tag(b, 'ProductName'),
    licence: tag(b, 'LicenceNumber'),
    marketed: tag(b, 'MarketInfo'),
    atcs: [...b.matchAll(/<ATC>([^<]*)<\/ATC>/g)].map((m) => m[1].trim()),
    substances: [...b.matchAll(/<ActiveSubstance>([^<]*)<\/ActiveSubstance>/g)].map((m) => unxml(m[1]).trim()),
    dispensing: tag(b, 'Status'),
    supply: tag(b, 'SupplyLegalStatus'),
    comment: tag(b, 'SupplyComments'),
  }));
  return { version: `${products.length} authorised products, published ${xml.match(/datePublished="([^"T]+)/)?.[1] ?? 'unknown'}` };
}

const isSingle = (p) => p.substances.length === 1;
const summarise = (p) => ({ licence: p.licence, product: p.name, marketed: p.marketed, legal: legalClass(p) });

export async function verify({ drug, parsed, keys: baseKeys }) {
  const keys = [...baseKeys, ...(ALIASES[drug.id] ?? [])];
  // Match on the ATC code or the ingredient name: some products (macrogol with salts, combinations) are filed
  // under another code but still contain the ingredient.
  const withIngredient = products.filter((p) => p.atcs.some((a) => a.startsWith(drug.atc)) || hasIngredient(p.substances.join(' '), keys));

  const brands = parsed.names.map((name) => {
    const matched = withIngredient.filter((p) => brandMatches(p.name, name));
    if (matched.length) {
      // Point at a marketed product where there is one.
      const best = matched.find((p) => p.marketed === 'Marketed') ?? matched[0];
      return { name, id: best.licence, url: registry.url, confirmed: true, note: null, matched: best.name, rows: matched };
    }
    const elsewhere = products.find((p) => brandMatches(p.name, name));
    const listed = leadingNames(withIngredient.filter((p) => isSingle(p) && p.marketed === 'Marketed').map((p) => p.name));
    return {
      name, id: null, url: null, confirmed: false, rows: [],
      note: elsewhere
        ? `authorised under this name with ${elsewhere.substances.join(' + ')}, not this ingredient`
        : `not on the HPRA list${listed.length ? ` (for this ingredient it lists ${listed.join(', ')})` : ''}`,
    };
  });

  const scoped = parsed.kind === 'brand' ? brands.flatMap((b) => b.rows) : withIngredient;
  const pool = statusPool(drug, scoped, isSingle);
  const tally = {};
  for (const p of pool) {
    const key = legalClass(p) ?? 'unknown';
    tally[key] = (tally[key] ?? 0) + 1;
  }
  const first = withIngredient.find((p) => p.marketed === 'Marketed') ?? withIngredient[0];

  return {
    ingredient: {
      registered: withIngredient.length > 0, id: first?.licence ?? null, url: registry.url,
      registeredProducts: withIngredient.length, searched: keys.join(', '),
    },
    brands: brands.map(({ rows: matched, ...b }) => ({ ...b, products: matched.slice(0, 6).map(summarise) })),
    registryStatus: aggregateStatus(pool.map(legalClass)),
    statusEvidence: pool.length ? { source: 'HPRA dispensing and supply status', products: tally } : null,
    flags: [],
  };
}
