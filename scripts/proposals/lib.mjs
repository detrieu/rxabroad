// Pure or injectable logic for scripts/propose.mjs and scripts/apply-proposals.mjs.
// No top-level side effects: the CLIs do the file and network work.

import { ingredientKeys, leadingNames } from '../verify/lib.mjs';

export const STATUSES = ['OTC', 'RX', 'MIXED', 'PHARMACY', 'CONTROLLED', 'BANNED', 'UNCONFIRMED', 'UNAVAILABLE'];
export const COLUMNS = [
  'drugId', 'generic', 'current_brand', 'current_status', 'current_confidence',
  'candidate_brands', 'registry_status', 'suggested_status', 'local_name', 'source_url', 'discovered',
  'decision', 'brand', 'status', 'note', 'reviewed',
];

export const NOT_KNOWN = 'Not known';

export const hasDiscover = (adapter) => typeof adapter?.discover === 'function';

/** Default scope: entry missing, UNCONFIRMED or low confidence (with `entryRules`: missing or UNCONFIRMED only).
 *  `all` drops that filter. Hidden drugs only with `candidates`. With `newOnly`: hidden drugs only, whatever their entry says. */
export function inScope(drug, code, { all = false, candidates = false, entryRules = false, newOnly = false } = {}) {
  if (newOnly) return Boolean(drug.hidden);
  if (drug.hidden) return candidates;
  if (all) return true;
  const entry = drug.countries?.[code];
  if (entryRules) return !entry || entry.status === 'UNCONFIRMED';
  return !entry || entry.status === 'UNCONFIRMED' || entry.confidence === 'low';
}

/** One sheet row (all values strings, '' for blanks) from a drug, its current entry for `code`, and a discover result. */
export function buildRow({ drug, code, result, discovered }) {
  const entry = drug.countries?.[code];
  const status = result.registryStatus ?? '';
  return {
    drugId: drug.id,
    generic: drug.generic,
    current_brand: entry?.brand ?? '',
    current_status: entry?.status ?? '',
    current_confidence: entry?.confidence ?? '',
    candidate_brands: leadingNames(result.products.map((p) => p.name), 6).join('; '),
    registry_status: status,
    // An adapter sets suggestedStatus to null when the registry's class could hide a controlled medicine.
    suggested_status: result.suggestedStatus === undefined ? status : (result.suggestedStatus ?? ''),
    local_name: result.localName ?? '',
    source_url: result.url ?? '',
    discovered,
    decision: '',
    brand: '',
    status: '',
    note: '',
    reviewed: '',
  };
}

/** One sheet row for an entry-rules country: no registry, so the registry columns are blank and `brand` is prefilled
 *  as NOT_KNOWN. The pharmacist fills status, source_url and reviewed. */
export function buildEntryRulesRow({ drug, code, discovered }) {
  const entry = drug.countries?.[code];
  return {
    drugId: drug.id,
    generic: drug.generic,
    current_brand: entry?.brand ?? '',
    current_status: entry?.status ?? '',
    current_confidence: entry?.confidence ?? '',
    candidate_brands: '',
    registry_status: '',
    suggested_status: '',
    local_name: '',
    source_url: '',
    discovered,
    decision: '',
    brand: NOT_KNOWN,
    status: '',
    note: '',
    reviewed: '',
  };
}

/** One sheet row with no registry data and no prefilled brand, for a full country with no registry call.
 *  The pharmacist fills brand, status, source_url and reviewed. */
export function buildBlankRow({ drug, code, discovered }) {
  return { ...buildEntryRulesRow({ drug, code, discovered }), brand: '' };
}

/** Runs discover for each drug in scope, sorted by drugId (plain < comparison, not localeCompare).
 *  With `entryRules` or `blank` it never touches `adapter` (which may be null) and builds blank-registry rows.
 *  `entryRules` wins over `blank`. `newOnly` limits the scope to hidden drugs. */
export async function proposeRows({ adapter, drugs, code, drugId, all, candidates, today, entryRules = false, newOnly = false, blank = false }) {
  const notes = [];
  const rows = [];
  let pool = [...drugs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (drugId) {
    pool = pool.filter((d) => d.id === drugId);
    if (pool.length && !inScope(pool[0], code, { all, candidates, entryRules, newOnly })) return { rows: [], notes, outOfScope: true };
  } else {
    pool = pool.filter((d) => inScope(d, code, { all, candidates, entryRules, newOnly }));
  }
  if (entryRules) {
    return { rows: pool.map((drug) => buildEntryRulesRow({ drug, code, discovered: today })), notes, outOfScope: false };
  }
  if (blank) {
    return { rows: pool.map((drug) => buildBlankRow({ drug, code, discovered: today })), notes, outOfScope: false };
  }
  // One drug at a time, so the client's throttle holds.
  for (const drug of pool) {
    const result = await adapter.discover({ drug, keys: ingredientKeys(drug) });
    if (result.note) notes.push({ drugId: drug.id, note: result.note });
    rows.push(buildRow({ drug, code, result, discovered: today }));
  }
  return { rows, notes, outOfScope: false };
}

const needsQuotes = /[",\r\n]/;
const field = (v) => {
  const s = String(v ?? '');
  return needsQuotes.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** RFC 4180: comma-separated, CRLF line ends, header row = COLUMNS; a field containing , " CR or LF is wrapped in quotes with " doubled. No BOM. */
export function toCsv(rows, columns = COLUMNS) {
  const lines = [columns, ...rows.map((r) => columns.map((c) => r[c] ?? ''))];
  return lines.map((cells) => cells.map(field).join(',')).join('\r\n') + '\r\n';
}

/** RFC 4180 parser: quoted fields with "" escapes, embedded commas and newlines, CRLF or LF, strips a leading UTF-8 BOM,
 *  ignores one trailing empty line. Returns raw strings (no trimming). */
export function parseCsv(text) {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const out = [];
  let row = [];
  let cell = '';
  let quoted = false;
  let started = false; // anything seen on the current line
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') { quoted = true; started = true; }
    else if (ch === ',') { row.push(cell); cell = ''; started = true; }
    else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      out.push(row);
      row = []; cell = ''; started = false;
    } else { cell += ch; started = true; }
  }
  if (started || cell !== '' || row.length) { row.push(cell); out.push(row); }
  return out;
}

/** parseCsv + header mapping to objects. Throws `Sheet is missing columns: a, b` when any entry of `columns` (default COLUMNS) is absent. */
export function parseSheet(text, columns = COLUMNS) {
  const [header = [], ...body] = parseCsv(text);
  const names = header.map((h) => h.trim());
  const missing = columns.filter((c) => !names.includes(c));
  if (missing.length) throw new Error(`Sheet is missing columns: ${missing.join(', ')}`);
  return body
    // A spreadsheet app may add empty lines or rows of empty cells.
    .filter((cells) => cells.some((c) => c.trim() !== ''))
    .map((cells) => Object.fromEntries(names.map((n, i) => [n, cells[i] ?? ''])));
}

const MARK_COLUMNS = ['decision', 'brand', 'status', 'note', 'reviewed'];

/** How many data rows of a sheet carry the pharmacist's marks. Throws on an unreadable sheet.
 *  A mark is a non-blank decision, brand, status, note or reviewed, plus source_url unless the sheet is a registry sheet.
 *  A registry sheet is one where any row has a registry_status or candidate_brands: there the script fills source_url
 *  itself, so it is not a mark. In a blank or entry-rules sheet the pharmacist fills source_url, so it is.
 *  With `entryRules`, a brand that is exactly NOT_KNOWN (the prefilled value) is not a mark. */
export function markedRows(text, { entryRules = false } = {}) {
  const rows = parseSheet(text);
  const registry = rows.some((r) => r.registry_status.trim() !== '' || r.candidate_brands.trim() !== '');
  const columns = registry ? MARK_COLUMNS : [...MARK_COLUMNS, 'source_url'];
  const isMark = (r, c) => {
    const v = r[c].trim();
    return entryRules && c === 'brand' && v === NOT_KNOWN ? false : v !== '';
  };
  return rows.filter((r) => columns.some((c) => isMark(r, c))).length;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date on this computer, as YYYY-MM-DD. */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Pure: never mutates `drugs` (structuredClone first). */
/** Today's date on this computer, as YYYY-MM-DD. */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A row marked approve or edit with `reviewed` left blank takes `today`, so the pharmacist needn't type the date. */
export function applyProposals({ rows, drugs, code, today = localToday() }) {
  const next = structuredClone(drugs);
  const byId = new Map(next.map((d) => [d.id, d]));
  const report = { applied: [], skipped: [], refused: [] };
  const seen = new Set();

  rows.forEach((raw, i) => {
    const row = i + 1;
    const r = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '').trim()]));
    const drugId = r.drugId;
    const decision = r.decision.toLowerCase();
    const refuse = (reason) => report.refused.push({ row, drugId, reason });

    if (!decision) return report.skipped.push({ row, drugId, reason: 'no decision' });
    if (decision === 'reject') return report.skipped.push({ row, drugId, reason: 'rejected' });
    const duplicate = seen.has(drugId);
    seen.add(drugId);
    if (decision !== 'approve' && decision !== 'edit') {
      return refuse(`decision must be approve, edit or reject, not "${raw.decision.trim()}"`);
    }
    const drug = byId.get(drugId);
    if (!drug) return refuse(`unknown drug id "${drugId}"`);
    if (duplicate) return refuse(`duplicate row for ${drugId}`);

    const entry = drug.countries?.[code];
    if (r.current_brand !== (entry?.brand ?? '') || r.current_status !== (entry?.status ?? '')) {
      return refuse(`sheet is stale: drugs.json now has brand "${entry?.brand ?? ''}" and status ${entry?.status ?? ''}`);
    }

    if (decision === 'approve' && !r.brand) return refuse('approve needs a brand: fill in the brand column');
    if (decision === 'edit' && (!r.brand || !r.status)) return refuse('edit needs both brand and status');

    const status = (decision === 'approve' ? r.status || r.suggested_status : r.status).toUpperCase();
    if (!STATUSES.includes(status)) {
      return refuse(`"${status}" is not a valid status (${STATUSES.join(', ')})`);
    }

    // Applying a blank source would also erase one the entry already has.
    if ((status === 'BANNED' || status === 'CONTROLLED') && !r.source_url) {
      return refuse(`${status} needs a source: fill in the source_url column`);
    }

    if (!r.reviewed) r.reviewed = today;
    if (!DATE_RE.test(r.reviewed)) return refuse('reviewed must be YYYY-MM-DD');

    const note = r.note || entry?.note || null;
    // Approval raises confidence to medium but never lowers a high entry.
    const confidence = entry?.confidence === 'high' ? 'high' : 'medium';
    const values = {
      brand: r.brand, status, confidence, note, source: r.source_url || null,
      ...(r.local_name ? { localName: r.local_name } : {}),
      reviewed: r.reviewed,
    };
    const target = entry ?? {};
    const changes = {};
    for (const [key, value] of Object.entries(values)) {
      if (target[key] !== value) changes[key] = [target[key], value];
      target[key] = value;
    }
    if (!entry) {
      if (!drug.countries) drug.countries = {};
      drug.countries[code] = target;
    }
    report.applied.push({ row, drugId, changes });
  });

  return { drugs: next, report };
}

const QUOTED = new Set(['brand', 'note', 'source', 'localName', 'reviewed']);
const show = (key, v) => (v === undefined ? '(none)' : QUOTED.has(key) ? JSON.stringify(v) : String(v));

export function formatReport(report, { write }) {
  const lines = [];
  const all = [
    ...report.applied.map((x) => ({ ...x, kind: 'applied' })),
    ...report.skipped.map((x) => ({ ...x, kind: 'skipped' })),
    ...report.refused.map((x) => ({ ...x, kind: 'refused' })),
  ].sort((a, b) => a.row - b.row);
  for (const x of all) {
    if (x.kind === 'applied') {
      const label = write ? 'applied  ' : 'would apply';
      const changes = Object.entries(x.changes).map(([k, [from, to]]) => `${k} ${show(k, from)} → ${show(k, to)}`);
      lines.push(`  ${label} ${x.drugId}: ${changes.length ? changes.join(', ') : 'no change'}`);
    } else if (x.kind === 'skipped') lines.push(`  skipped   ${x.drugId}: ${x.reason}`);
    else lines.push(`  refused   ${x.drugId}: ${x.reason}`);
  }
  lines.push(`${write ? 'Applied' : 'Would apply'} ${report.applied.length} · skipped ${report.skipped.length} · refused ${report.refused.length}`);
  return lines.join('\n');
}
