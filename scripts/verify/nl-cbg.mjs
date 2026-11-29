// Netherlands: the CBG-MEB Medicines Information Bank (Geneesmiddeleninformatiebank). Its full metadata
// export is one pipe-separated file (~19,600 products, national and EU-wide), free, no key.
// https://www.geneesmiddeleninformatiebank.nl/metadata.csv

import { aggregateStatus, brandMatches, hasIngredient, leadingNames, norm, statusPool } from './lib.mjs';

const CSV = 'https://www.geneesmiddeleninformatiebank.nl/metadata.csv';

export const registry = { code: 'NL', name: 'CBG Medicines Information Bank (Netherlands)', url: 'https://www.geneesmiddeleninformatiebank.nl/' };
// Opium Act medicines are plain "Uitsluitend recept" in the register; the Act's lists aren't in it.
export const cannotDetect = ['CONTROLLED'];
// Every medicine authorised for the Dutch market is in the register, so finding nothing proves it isn't sold.
export const provesAbsence = true;

// Dutch spellings the English stems in lib.mjs miss.
const DUTCH = {
  diphenhydramine: ['DIFENHYDRAMINE'],
  pseudoephedrine: ['PSEUDO EFEDRINE', 'PSEUDOEFEDRINE'],
  amphetamine: ['DEXAMFETAMINE', 'LISDEXAMFETAMINE'],
  simeticone: ['SIMETICON'],
};

// Dispensing status ("afleverstatus"). Products sold by pack size ("UA meer dan 50 eenheden - UAD maximaal 50")
// count as drugstore sale, since the smaller packs are on the shelf.
function legalClass(status) {
  if (status.startsWith('Uitsluitend recept')) return 'RX';
  if (status.includes('Algemene verkoop') || status.includes('drogist')) return 'OTC';
  if (status.startsWith('Uitsluitend apotheek')) return 'PHARMACY';
  return null;
}

let rows;

export async function open({ createClient }) {
  const client = createClient({ perSecond: 1 });
  const [header, ...lines] = (await client.text(CSV)).split(/\r?\n/).filter(Boolean);
  const cols = header.split('|');
  rows = lines.map((line) => {
    const cells = line.split('|');
    return Object.fromEntries(cols.map((c, i) => [c, cells[i] ?? '']));
  });
  return { version: `${rows.length} registered products` };
}

const atcOf = (row) => row.ATC.split(' - ')[0].trim();
const isSingle = (row) => !row.WERKZAMESTOFFEN.includes('#');
const summarise = (row) => ({ licence: row.REGISTRATIENUMMER, product: row.PRODUCTNAAM, legal: legalClass(row.AFLEVERSTATUS) });

export async function verify({ drug, parsed, keys }) {
  // The ATC code is the cleanest match, since Dutch ingredient names drop or change endings (OMEPRAZOL, OXYCODON).
  // Without one (a combination, or a medicine filed under another code) fall back to the ingredient name.
  const byAtc = rows.filter((r) => atcOf(r).startsWith(drug.atc));
  const allKeys = [...keys, ...(DUTCH[drug.id] ?? [])];
  const withIngredient = byAtc.length ? byAtc : rows.filter((r) => hasIngredient(r.WERKZAMESTOFFEN, allKeys));

  const brands = parsed.names.map((name) => {
    const matched = withIngredient.filter((r) => brandMatches(r.PRODUCTNAAM, name));
    if (matched.length) {
      return { name, id: matched[0].REGISTRATIENUMMER, url: matched[0].PRODUCTDETAIL_LINK || registry.url, confirmed: true, note: null, matched: matched[0].PRODUCTNAAM, rows: matched };
    }
    const elsewhere = rows.find((r) => brandMatches(r.PRODUCTNAAM, name));
    const listed = leadingNames(withIngredient.filter(isSingle).map((r) => r.PRODUCTNAAM));
    return {
      name, id: null, url: null, confirmed: false, rows: [],
      note: elsewhere
        ? `registered under this name with ${elsewhere.WERKZAMESTOFFEN.replace(/#/g, ' + ')}, not this ingredient`
        : `not in the CBG register${listed.length ? ` (for this ingredient it lists ${listed.join(', ')})` : ''}`,
    };
  });

  const scoped = parsed.kind === 'brand' ? brands.flatMap((b) => b.rows) : withIngredient;
  const pool = statusPool(drug, scoped, isSingle);
  const tally = {};
  for (const r of pool) {
    const key = norm(r.AFLEVERSTATUS).split(' ').slice(0, 4).join(' ');
    tally[key] = (tally[key] ?? 0) + 1;
  }

  return {
    ingredient: {
      registered: withIngredient.length > 0,
      id: withIngredient[0]?.REGISTRATIENUMMER ?? null,
      url: withIngredient[0]?.PRODUCTDETAIL_LINK || registry.url,
      registeredProducts: withIngredient.length,
      searched: byAtc.length ? drug.atc : allKeys.join(', '),
    },
    brands: brands.map(({ rows: matched, ...b }) => ({ ...b, products: matched.slice(0, 6).map(summarise) })),
    registryStatus: aggregateStatus(pool.map((r) => legalClass(r.AFLEVERSTATUS))),
    statusEvidence: pool.length ? { source: 'CBG dispensing status (afleverstatus)', products: tally } : null,
    flags: [],
  };
}
