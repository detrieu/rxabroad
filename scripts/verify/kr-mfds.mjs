// South Korea: the Ministry of Food and Drug Safety's drug database (nedrug). Its search exports to Excel,
// one request per ingredient. Free, no key.
// https://nedrug.mfds.go.kr/searchDrug

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { aggregateStatus, brandMatches, hasIngredient, leadingNames, primaryIngredient, statusPool, unxml } from './lib.mjs';

const EXPORT = 'https://nedrug.mfds.go.kr/searchDrug/getExcel';
const itemUrl = (seq) => `https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=${seq}`;

export const registry = { code: 'KR', name: 'MFDS drug database (nedrug, South Korea)', url: 'https://nedrug.mfds.go.kr/searchDrug' };
export const cannotDetect = [];
// Every approved product is in the database, so a search that finds nothing proves it isn't sold.
export const provesAbsence = true;

// The English ingredient name to search for, where it isn't the first word of our generic name.
const SEARCH = {
  paracetamol: 'acetaminophen',
  aspirin: 'aspirin',
  'polyethylene-glycol': 'macrogol',
  simeticone: 'simethicone',
  meclozine: 'meclizine',
  'oral-rehydration-salts': 'oral rehydration',
  'antibiotic-ointment': 'bacitracin',
  'insulin-regular': 'insulin human',
  'insulin-nph': 'insulin human',
  bismuth: 'bismuth',
  'bismuth-subsalicylate': 'bismuth',
  'atovaquone-proguanil': 'atovaquone',
};
const ALIASES = { 'insulin-regular': ['HUMAN INSULIN'], 'insulin-nph': ['HUMAN INSULIN'] };
// Products filed under another anatomical group: diphenhydramine and doxylamine sleep aids are N05CM.
const EXTRA_ATC = { diphenhydramine: ['N05CM'], doxylamine: ['N05CM'], dimenhydrinate: ['A04AD'], meclozine: ['A04AD'] };

// Export columns: A item code, B Korean name, C English name, I cancelled or normal, N Rx or OTC,
// O finished product or raw material, R narcotic class, Z ATC code, AD English ingredients.
function readSheet(buf) {
  const file = path.join(os.tmpdir(), `rxabroad-kr-${process.pid}.xlsx`);
  fs.writeFileSync(file, buf);
  try {
    const xml = execFileSync('unzip', ['-p', file, 'xl/worksheets/sheet1.xml'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    return [...xml.matchAll(/<row[^>]*>(.*?)<\/row>/gs)].slice(1).map(([, row]) => {
      const cells = {};
      for (const [, col, body] of row.matchAll(/<c r="([A-Z]+)\d+"[^>]*>(.*?)<\/c>/gs)) cells[col] = unxml(body.replace(/<[^>]+>/g, ''));
      return cells;
    });
  } finally {
    fs.rmSync(file, { force: true });
  }
}

function legalClass(row) {
  if (/마약|향정/.test(row.R ?? '')) return 'CONTROLLED';
  if ((row.N ?? '').startsWith('전문')) return 'RX';
  // General medicines are sold in pharmacies, a handful also at convenience stores: either way, no prescription.
  if ((row.N ?? '').startsWith('일반')) return 'NO_RX';
  return null;
}

let client;

export async function open({ createClient }) {
  client = createClient({ perSecond: 1 });
  return {};
}

// A search with no results is still a workbook (header row only). An HTML page is the server's error page.
const isWorkbook = (buf) => buf[0] === 0x50 && buf[1] === 0x4b;

async function search(term) {
  const buf = await client.form(EXPORT, [
    ['searchYn', 'true'], ['searchDivision', 'detail'], ['ingrEngName', term],
    ['ExcelRowdata', '0'], ['ExcelRowdata', '0'], ['ExcelRowdata2', '0'], ['excelSearchCnt', '10000'],
  ], isWorkbook);
  return buf ? readSheet(buf) : [];
}

const isSingle = (row) => !/[,/]/.test(row.AD ?? '');
const summarise = (row) => ({ licence: row.A, product: row.B, legal: legalClass(row) });

// Our brand field pairs the English name with the Korean one: "Tylenol (타이레놀)".
function koreanNames(brand) {
  const map = new Map();
  for (const [, en, ko] of brand.matchAll(/([^/()]+?)\s*\(([^)]*[가-힣][^)]*)\)/g)) map.set(en.trim(), ko.replace(/\s+/g, ''));
  return map;
}

export async function verify({ drug, entry, parsed, keys: baseKeys }) {
  const term = SEARCH[drug.id] ?? primaryIngredient(drug).toLowerCase();
  const keys = [...baseKeys, ...(ALIASES[drug.id] ?? [])];
  const atcs = [drug.atc, ...(EXTRA_ATC[drug.id] ?? [])];
  const live = (await search(term)).filter((r) => r.I === '정상' && (r.O ?? '').startsWith('완제') && !(r.B ?? '').includes('수출'));
  // The ATC code, or the ingredient in the same anatomical group (so hydrocortisone tablets don't count for the cream).
  const withIngredient = live.filter((r) => atcs.some((a) => (r.Z ?? '').startsWith(a))
    || (hasIngredient(r.AD ?? '', keys) && (!r.Z || r.Z[0] === drug.atc[0])));

  const ko = koreanNames(entry.brand);
  const brands = parsed.names.map((name) => {
    const local = ko.get(name);
    const matched = withIngredient.filter((r) => brandMatches(r.C ?? '', name) || (local && (r.B ?? '').replace(/\s+/g, '').startsWith(local)));
    if (matched.length) return { name, id: matched[0].A, url: itemUrl(matched[0].A), confirmed: true, note: null, matched: matched[0].B, rows: matched };
    const listed = leadingNames(withIngredient.filter(isSingle).map((r) => r.C || r.B));
    return { name, id: null, url: null, confirmed: false, rows: [], note: `not in the MFDS database${listed.length ? ` (for this ingredient it lists ${listed.join(', ')})` : ''}` };
  });

  const scoped = parsed.kind === 'brand' ? brands.flatMap((b) => b.rows) : withIngredient;
  const pool = statusPool(drug, scoped, isSingle);
  const tally = {};
  for (const r of pool) {
    const key = legalClass(r) ?? 'unknown';
    tally[key] = (tally[key] ?? 0) + 1;
  }

  return {
    ingredient: {
      registered: withIngredient.length > 0, id: withIngredient[0]?.A ?? null,
      url: withIngredient[0] ? itemUrl(withIngredient[0].A) : registry.url, registeredProducts: withIngredient.length, searched: term,
    },
    brands: brands.map(({ rows: matched, ...b }) => ({ ...b, products: matched.slice(0, 6).map(summarise) })),
    registryStatus: aggregateStatus(pool.map(legalClass)),
    statusEvidence: pool.length ? { source: 'MFDS Rx/OTC class and narcotic class', products: tally } : null,
    flags: [],
  };
}
