// Shared helpers for the registry verifiers. See run.mjs for usage.

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DRUGS_PATH = path.join(ROOT, 'src/data/drugs.json');

// Registry responses are cached for a day, which is also what NLM asks of RxNorm API users.
const CACHE_DIR = path.join(ROOT, 'node_modules/.cache/rxabroad-verify');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

// Optional adapter export, used by scripts/propose.mjs to draft a new entry:
//   discover({ drug, keys }) → { searched, url, localName?, products, registryStatus, suggestedStatus?, statusEvidence, note? }
// It searches the registry for the drug without reading the current entry.
//   searched        the term or ATC code searched, or null when there was nothing to search
//   url             the page to cite as the entry's source (a product record, else the registry home)
//   localName       the ingredient's name in the country's language, when known
//   products        marketed products only: [{ name, id, url, legalClass, status }]
//                   legalClass is the registry's own class text; status is one of the app's Status values
//                   (GB: licensed products, because the MHRA index has no marketing flag)
//   registryStatus  aggregateStatus() over the products, so it can also be 'NO_RX' or null
//   suggestedStatus (optional) null when that class can't rule out a controlled medicine, so no status is suggested
//   statusEvidence  { source, products: { <class>: count } } or null (AU: { source, schedules })
//   note            why nothing was searched, there are no products, or no status is suggested
// us-rxnorm.mjs, ca-dpd.mjs, gb-mhra.mjs, ie-hpra.mjs, au-amt.mjs, es-cima.mjs and it-aifa.mjs have it.
export const ADAPTERS = {
  US: './us-rxnorm.mjs',
  CA: './ca-dpd.mjs',
  SG: './sg-hsa.mjs',
  FR: './fr-bdpm.mjs',
  GB: './gb-mhra.mjs',
  JP: './jp-mhlw.mjs',
  DE: './de-amice.mjs',
  MX: './mx-cofepris.mjs',
  IT: './it-aifa.mjs',
  ES: './es-cima.mjs',
  TR: './tr-titck.mjs',
  VN: './vn-dav.mjs',
  ET: './et-eris.mjs',
  PT: './pt-infomed.mjs',
  MA: './ma-ammps.mjs',
  NL: './nl-cbg.mjs',
  IE: './ie-hpra.mjs',
  KR: './kr-mfds.mjs',
  AE: './ae-doh.mjs',
  AU: './au-amt.mjs',
};

export const loadAdapter = (code) => import(new URL(ADAPTERS[code], import.meta.url).href);

export const loadDrugs = (file = DRUGS_PATH) => JSON.parse(fs.readFileSync(file, 'utf8'));
export const serializeDrugs = (drugs) => JSON.stringify(drugs, null, 2) + '\n';
export const saveDrugs = (drugs, file = DRUGS_PATH) => fs.writeFileSync(file, serializeDrugs(drugs));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * A polite HTTP client: throttled, retried, and disk-cached.
 * `json(url)` returns parsed JSON, or null on a 404 or an empty body (how openFDA and DPD say "no matches").
 * `post(url, payload)` sends a JSON body and returns the parsed JSON answer, cached per body.
 * `text(url, encoding)` returns the decoded body.
 * `form(url, params, valid)` sends a URL-encoded form (repeated keys allowed) and returns the raw body as a Buffer.
 *   A body `valid` rejects (a server's error page) is retried and never cached.
 * `buffer(url, valid)` returns the raw body of a GET as a Buffer, with the same check.
 */
export function createClient({ perSecond = 5, useCache = true } = {}) {
  const gap = 1000 / perSecond;
  let next = 0;

  async function bytes(url, body, contentType = 'application/json', valid = () => true) {
    const file = path.join(CACHE_DIR, crypto.createHash('sha1').update(body ? `${url}\n${body}` : url).digest('hex'));
    if (useCache && fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < CACHE_TTL_MS) {
      return fs.readFileSync(file);
    }
    for (let attempt = 0; ; attempt++) {
      const wait = next - Date.now();
      next = Math.max(Date.now(), next) + gap;
      if (wait > 0) await sleep(wait);
      try {
        const headers = { 'User-Agent': 'rxabroad-verify (+https://rxabroad.com)', ...(body ? { 'Content-Type': contentType } : {}) };
        const res = await fetch(url, body ? { method: 'POST', headers, body } : { headers });
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        if (!valid(buf)) throw new Error('unexpected response body');
        fs.mkdirSync(CACHE_DIR, { recursive: true });
        fs.writeFileSync(file, buf);
        return buf;
      } catch (err) {
        if (attempt >= 3) throw new Error(`${url}: ${err.message}`);
        await sleep(1500 * (attempt + 1));
      }
    }
  }

  return {
    async json(url) {
      const body = (await bytes(url))?.toString('utf8').trim();
      return body ? JSON.parse(body) : null;
    },
    async post(url, payload) {
      const body = (await bytes(url, JSON.stringify(payload)))?.toString('utf8').trim();
      return body ? JSON.parse(body) : null;
    },
    async buffer(url, valid) {
      return bytes(url, undefined, undefined, valid);
    },
    async form(url, params, valid) {
      return bytes(url, new URLSearchParams(params).toString(), 'application/x-www-form-urlencoded', valid);
    },
    async text(url, encoding = 'utf-8') {
      const buf = await bytes(url);
      return buf ? new TextDecoder(encoding).decode(buf) : null;
    },
  };
}

export const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Rows of the first sheet of an .xlsx, each as { A: ..., B: ... }, read with the system unzip. */
export function sheetRows(file) {
  const part = (name) => execFileSync('unzip', ['-p', file, name], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  // Phonetic guides (<rPh>) repeat the text in kana and are not part of the cell.
  const strings = [...part('xl/sharedStrings.xml').matchAll(/<si>(.*?)<\/si>/gs)].map(([, si]) =>
    unxml([...si.replace(/<rPh.*?<\/rPh>/gs, '').matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => m[1]).join('')));
  const rows = [];
  for (const [, row] of part('xl/worksheets/sheet1.xml').matchAll(/<row[^>]*>(.*?)<\/row>/gs)) {
    const cells = {};
    for (const [, col, attrs, body] of row.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      const v = body?.match(/<v>([^<]*)<\/v>/)?.[1];
      if (v !== undefined) cells[col] = attrs.includes('t="s"') ? strings[Number(v)] : v;
    }
    rows.push(cells);
  }
  return rows;
}

/** Uppercase, accents stripped, punctuation to spaces: "Diphénhydramine (chlorhydrate)" → "DIPHENHYDRAMINE CHLORHYDRATE". */
export function norm(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

// Names a registry may use for the ingredient when it differs from the INN in drugs.json.
const INGREDIENT_ALIASES = {
  paracetamol: ['ACETAMINOPHEN'],
  aspirin: ['ASPIRIN'],
  amphetamine: ['AMFETAMINE', 'DEXAMFETAMINE', 'DEXTROAMPHETAMINE'],
  'insulin-glargine': ['INSULINE GLARGINE'],
  'insulin-lispro': ['INSULINE LISPRO'],
  'insulin-aspart': ['INSULINE ASPART'],
  'insulin-regular': ['INSULINE HUMAINE', 'INSULIN REGULAR', 'INSULIN SOLUBLE', 'INSULIN SEMI SYNTHETIC', 'INSULIN INJECTION HUMAN'],
  'insulin-nph': ['INSULINE HUMAINE', 'INSULINE ISOPHANE', 'ISOPHANE INSULIN', 'INSULIN HUMAN', 'INSULIN NPH'],
  'insulin-detemir': ['INSULINE DETEMIR'],
  'insulin-degludec': ['INSULINE DEGLUDEC'],
  simeticone: ['SIMETHICONE'],
  guaifenesin: ['GUAIPHENESIN'],
  meclozine: ['MECLIZINE', 'MECLOZINE'],
  'polyethylene-glycol': ['MACROGOL'],
  epinephrine: ['ADRENALIN'],
};

/** A drug covering two ingredients ("Hydrocodone / Paracetamol combination") rather than one. */
export const isCombo = (drug) => drug.generic.includes(' / ');

/** The drug's first-listed ingredient, cleaned: "Acetylsalicylic acid (Aspirin)" → "Acetylsalicylic acid". */
export function primaryIngredient(drug) {
  return drug.generic.split(' / ')[0].replace(/\s*\(.*?\)/g, '').replace(/\s+combination$/i, '').trim();
}

/** Every ingredient the drug names, cleaned as primaryIngredient() does.
 *  "Hydrocodone / Paracetamol combination" → ["Hydrocodone", "Paracetamol"] */
export function listedIngredients(drug) {
  return drug.generic.split(' / ').map((generic) => primaryIngredient({ generic }));
}

/**
 * Normalised stems to look for in a registry's ingredient field. Truncated to 12 characters so
 * the English INN also matches its French form ("ATORVASTATIN" ⊂ "ATORVASTATINE").
 */
export function ingredientKeys(drug) {
  return [norm(primaryIngredient(drug)).slice(0, 12), ...(INGREDIENT_ALIASES[drug.id] ?? [])];
}

/** True when a key starts a word in `text`, so OMEPRAZOLE doesn't match ESOMEPRAZOLE. */
export function hasIngredient(text, keys) {
  const t = ` ${norm(text)}`;
  return keys.some((k) => t.includes(` ${k}`));
}

/** True when `names` (one string per ingredient of a product) has at least 2 items and covers every listed ingredient. */
export function hasEveryIngredient(drug, names) {
  if (names.length < 2) return false;
  return listedIngredients(drug).every((ingredient) => {
    const stem = norm(ingredient).slice(0, 12);
    const keys = [stem, ...(INGREDIENT_ALIASES[ingredient.toLowerCase()] ?? [])];
    const joined = stem.replace(/ /g, '');
    // The second test matches a name split in two: "ETHINYL ESTRADIOL" for Ethinylestradiol.
    return names.some((n) => hasIngredient(n, keys) || norm(n).replace(/ /g, '').startsWith(joined));
  });
}

/**
 * "TYLENOL EXTRA STRENGTH" is a Tylenol product, and so is the run-together family name "IMODIUMCAPS"
 * for Imodium. Short brands must match a whole word. Callers also check the ingredient.
 */
export function brandMatches(productName, brand) {
  const p = norm(productName);
  const b = norm(brand);
  return !!b && (p === b || p.startsWith(`${b} `) || (b.length >= 5 && p.startsWith(b)));
}

/** The names a registry does list for an ingredient, most products first: context for a brand it doesn't. */
export function leadingNames(productNames, max = 6) {
  const tally = new Map();
  for (const n of productNames) {
    const first = norm(n).split(' ')[0];
    if (first) tally.set(first, (tally.get(first) ?? 0) + 1);
  }
  return [...tally].sort((a, b) => b[1] - a[1]).slice(0, max).map(([name]) => name);
}

const GENERIC_RE = /^(sold\b|generic\b|ask\b|french name)/i;
const UNAVAILABLE_RE = /^(not\b|no\b|unavailable|uncommon)/i;
const OTHER_RE = /^(prescription|pharmacy|otc\b|marketed|availability|labeled)/i;

/**
 * Reads the free-text "brand" field.
 *   brand        "Advil / Motrin", "Norvasc (mostly sold generic)"  → names to look up
 *   generic      "Sold generic", "Ask for it by the generic name…"  → only the ingredient can be checked
 *   unavailable  "Not commonly available"                            → a registry hit contradicts the entry
 *   other        "Pharmacy-only with purchase limits"               → a statement about status, not a name
 */
export function parseBrand(text) {
  const head = text.split(/\s+—\s+|;/)[0].trim();
  if (GENERIC_RE.test(head)) return { kind: 'generic', names: [] };
  if (/^not known\b/i.test(head)) return { kind: 'other', names: [] };
  if (UNAVAILABLE_RE.test(head)) return { kind: 'unavailable', names: [] };
  if (OTHER_RE.test(head)) return { kind: 'other', names: [] };
  const names = head
    .split(/\s+\/\s+|,?\s+or\s+/)
    .map((part) => part.replace(/\s*\(.*?\)/g, '').trim())
    // A quoted name is the local generic ("mélatonine" supplements), not a brand.
    .filter((n) => n && !n.startsWith('"') && n.split(/\s+/).length <= 4 && !GENERIC_RE.test(n) && !UNAVAILABLE_RE.test(n) && !OTHER_RE.test(n));
  return names.length ? { kind: 'brand', names } : { kind: 'other', names: [] };
}

/**
 * Collapses per-product legal classes into one registry status.
 * NO_RX means "not prescription-only" where the registry can't tell shelf from behind-the-counter.
 */
export function aggregateStatus(list) {
  const all = list.filter(Boolean);
  // One odd product among dozens shouldn't recolour the whole ingredient: a class needs a 10% share to count.
  const set = new Set(all.filter((s) => all.filter((x) => x === s).length >= all.length * 0.1));
  if (set.size === 0) return null;
  if (set.has('CONTROLLED')) return 'CONTROLLED';
  if (set.size === 1) return [...set][0];
  return set.has('RX') ? 'MIXED' : 'NO_RX';
}

/**
 * Products to read the legal class from. A single-ingredient drug is judged on its single-ingredient
 * products (so "Panadol Cold Relief" doesn't colour "Panadol"), unless the brand only exists as a combination.
 */
export function statusPool(drug, products, isSingleIngredient) {
  if (isCombo(drug)) return products;
  const single = products.filter(isSingleIngredient);
  return single.length ? single : products;
}

/** 'agree' | 'differ' | 'na' (the registry can't speak to this status, or the entry makes no status claim). */
export function compareStatus(entryStatus, registryStatus, cannotDetect = []) {
  if (!registryStatus) return 'na';
  if (['BANNED', 'UNCONFIRMED', 'UNAVAILABLE'].includes(entryStatus)) return 'na';
  if (cannotDetect.includes(entryStatus)) return 'na';
  if (registryStatus === 'NO_RX') return entryStatus === 'OTC' || entryStatus === 'PHARMACY' ? 'agree' : 'differ';
  return entryStatus === registryStatus ? 'agree' : 'differ';
}

/**
 * What discover() lists, and what it reads the status from. Unlike statusPool(), it never falls back to
 * combinations for a single drug, or to single products for a combination.
 */
export function draftProducts(drug, products, { isSingle, namesOf }) {
  if (!isCombo(drug)) return { products, pool: products.filter(isSingle) };
  const full = products.filter((p) => hasEveryIngredient(drug, namesOf(p)));
  return { products: full, pool: full };
}

/** A value valid in products[].status: null and NO_RX become 'UNCONFIRMED'. */
export function productStatus(status) {
  return !status || status === 'NO_RX' ? 'UNCONFIRMED' : status;
}

/**
 * The suggestion part of a discover() result. `blank` holds reasons to suggest no status, `info` reasons
 * that only add a note; falsy items are ignored.
 * → {} | { note } | { suggestedStatus: null, note }
 */
export function draftSuggestion({ registryStatus, classes, blank, info }) {
  const blanking = blank.filter(Boolean);
  // aggregateStatus() drops a class under a 10% share, so a controlled product can be hidden.
  if (classes.includes('CONTROLLED') && registryStatus !== 'CONTROLLED') blanking.push('Some products are controlled: no status suggested');
  const reasons = [...blanking, ...info.filter(Boolean)];
  if (!reasons.length) return {};
  return { ...(blanking.length ? { suggestedStatus: null } : {}), note: reasons.join('. ') };
}
