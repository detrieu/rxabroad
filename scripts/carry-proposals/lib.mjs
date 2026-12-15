// Pure logic for scripts/apply-carry-proposals.mjs.
// No top-level side effects: the CLI does the file work.

export const CARRY_COLUMNS = [
  'country', 'rule', 'text', 'verdict', 'maxDays', 'applyDaysBefore', 'coversUnregistered', 'source',
  'rating', 'quote', 'openPoints', 'checkedAt', 'decision', 'reviewed',
];
export const RULES = ['rx', 'otc', 'controlled'];
export const VERDICTS = ['allowed', 'limit', 'document', 'permit', 'banned']; // same as Rule['verdict']

const WRITE_ORDER = ['text', 'verdict', 'maxDays', 'applyDaysBefore', 'coversUnregistered', 'source', 'checkedAt', 'reviewed'];
const NUMBER_FIELDS = ['maxDays', 'applyDaysBefore'];

/** YYYY-MM-DD that is a real calendar date. */
export function isIsoDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function isHttps(s) {
  try {
    return new URL(s).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Pure: never mutates `defaults` (structuredClone first). */
export function applyCarryProposals({ rows, defaults, codes, today }) {
  const next = structuredClone(defaults);
  const report = { applied: [], skipped: [], refused: [], manual: [] };
  const seen = new Set();

  rows.forEach((raw, i) => {
    const row = i + 1;
    const r = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v ?? '').trim()]));
    const cc = r.country.toUpperCase();
    const rule = r.rule.toLowerCase();
    const id = `${cc} ${rule}`;
    const decision = r.decision.toLowerCase();
    const refuse = (reason) => report.refused.push({ row, id, reason });

    if (!decision) return report.skipped.push({ row, id, reason: 'no decision' });
    if (decision === 'reject') return report.skipped.push({ row, id, reason: 'rejected' });
    const key = `${cc}:${rule}`;
    const duplicate = seen.has(key);
    seen.add(key);
    if (decision !== 'approve' && decision !== 'edit') {
      return refuse(`decision must be approve, edit or reject, not "${raw.decision.trim()}"`);
    }
    if (!codes.includes(cc)) return refuse(`unknown country "${cc}"`);
    if (!RULES.includes(rule)) return refuse(`rule must be rx, otc or controlled, not "${raw.rule.trim()}"`);
    if (duplicate) return refuse(`duplicate row for ${id}`);
    if (rule === 'controlled') return report.manual.push({ row, id });

    if (!r.text) return refuse('needs text: fill in the text column');
    if (!r.source) return refuse('needs a source: fill in the source column');
    if (!isHttps(r.source)) return refuse('source must be an https URL');
    if (r.verdict && !VERDICTS.includes(r.verdict)) {
      return refuse(`"${r.verdict}" is not a valid verdict (${VERDICTS.join(', ')})`);
    }
    for (const f of NUMBER_FIELDS) {
      if (r[f] && !/^[1-9]\d*$/.test(r[f])) return refuse(`${f} must be a positive whole number`);
    }
    let covers;
    if (r.coversUnregistered) {
      const v = r.coversUnregistered.toLowerCase();
      if (v !== 'true' && v !== 'false' && v !== 'yes' && v !== 'no') return refuse('coversUnregistered must be yes or no');
      covers = v === 'true' || v === 'yes';
    }
    if (!r.checkedAt) return refuse('checkedAt date missing');
    if (!isIsoDate(r.checkedAt)) return refuse('checkedAt must be YYYY-MM-DD');
    const reviewed = r.reviewed || today;
    if (!isIsoDate(reviewed)) return refuse('reviewed must be YYYY-MM-DD');

    const cells = {
      text: r.text,
      verdict: r.verdict,
      maxDays: r.maxDays ? Number(r.maxDays) : '',
      applyDaysBefore: r.applyDaysBefore ? Number(r.applyDaysBefore) : '',
      coversUnregistered: covers ?? '',
      source: r.source,
      checkedAt: r.checkedAt,
      reviewed,
    };
    const value = {};
    for (const k of WRITE_ORDER) if (cells[k] !== '') value[k] = cells[k];

    const old = next[cc]?.[rule] ?? {};
    const changes = {};
    for (const k of new Set([...Object.keys(old), ...Object.keys(value)])) {
      if (old[k] !== value[k]) changes[k] = [old[k], value[k]];
    }
    if (!next[cc]) next[cc] = {};
    next[cc][rule] = value;
    report.applied.push({ row, id, changes });
  });

  return { defaults: next, report };
}

const QUOTED = new Set(['text', 'verdict', 'source', 'checkedAt', 'reviewed']);
const show = (key, v) => (v === undefined ? '(none)' : QUOTED.has(key) ? JSON.stringify(v) : String(v));

export function formatCarryReport(report, { write }) {
  const lines = [];
  const all = [
    ...report.applied.map((x) => ({ ...x, kind: 'applied' })),
    ...report.skipped.map((x) => ({ ...x, kind: 'skipped' })),
    ...report.refused.map((x) => ({ ...x, kind: 'refused' })),
    ...report.manual.map((x) => ({ ...x, kind: 'manual' })),
  ].sort((a, b) => a.row - b.row);
  for (const x of all) {
    if (x.kind === 'applied') {
      const label = write ? 'applied  ' : 'would apply';
      const changes = Object.entries(x.changes).map(([k, [from, to]]) => `${k} ${show(k, from)} → ${show(k, to)}`);
      lines.push(`  ${label} ${x.id}: ${changes.length ? changes.join(', ') : 'no change'}`);
    } else if (x.kind === 'skipped') lines.push(`  skipped   ${x.id}: ${x.reason}`);
    else if (x.kind === 'refused') lines.push(`  refused   ${x.id}: ${x.reason}`);
    else lines.push(`  by hand   ${x.id}: enter by hand in CONTROLLED_RULE`);
  }
  lines.push(
    `${write ? 'Applied' : 'Would apply'} ${report.applied.length} · skipped ${report.skipped.length} · refused ${report.refused.length} · by hand ${report.manual.length}`,
  );
  return lines.join('\n');
}

/** Countries sorted by code, rx before otc, keys in WRITE_ORDER, so the file diffs cleanly. */
export function serializeDefaults(defaults) {
  const out = {};
  for (const cc of Object.keys(defaults).sort()) {
    out[cc] = {};
    for (const rule of ['rx', 'otc']) {
      const v = defaults[cc][rule];
      if (!v) continue;
      out[cc][rule] = Object.fromEntries(WRITE_ORDER.filter((k) => v[k] !== undefined).map((k) => [k, v[k]]));
    }
  }
  return JSON.stringify(out, null, 2) + '\n';
}
