// Pure logic for scripts/go-live-check.mjs: is a hidden country ready to show? No I/O.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isDate = (v) => typeof v === 'string' && DATE_RE.test(v);
/** What the pages show as an entry's source. */
const hasSource = (entry) => isText(entry?.source) || isText(entry?.verified?.url);
const ruled = (r) => isText(r?.source) && isDate(r?.checkedAt);

function carryRules({ code, drugs, carryDefaults, controlledRule }) {
  const missing = [];
  if (!ruled(carryDefaults?.[code]?.rx)) missing.push('no ruled Rx default');
  if (!ruled(carryDefaults?.[code]?.otc)) missing.push('no ruled OTC default');
  if (drugs.some((d) => d.countries?.[code]?.status === 'CONTROLLED') && !ruled(controlledRule?.[code])) {
    missing.push('CONTROLLED entries but no ruled controlled rule');
  }
  return { id: 'carry-rules', label: 'Carry rules', pass: missing.length === 0, detail: missing.length ? missing.join('; ') : 'ruled' };
}

/** country: { code, name, kind?, hidden? }; drugs: the raw drugs.json array (hidden drugs are ignored here). */
export function goLiveCheck({ country, drugs, carryDefaults, controlledRule }) {
  const code = country.code;
  const shown = drugs.filter((d) => !d.hidden);
  const n = shown.length;
  const entryOf = (d) => d.countries?.[code];
  const criteria = [carryRules({ code, drugs: shown, carryDefaults, controlledRule })];

  if (country.kind === 'entry-rules') {
    const ok = shown.filter((d) => {
      const e = entryOf(d);
      return e && e.status !== 'UNCONFIRMED' && hasSource(e) && isDate(e.reviewed);
    }).length;
    criteria.push({
      id: 'entries', label: 'Entries', pass: n > 0 && ok === n,
      detail: `${ok} of ${n} medicines have a ruled status, a source and a reviewed date`,
    });
  } else {
    const restricted = shown.map(entryOf).filter((e) => e && (e.status === 'BANNED' || e.status === 'CONTROLLED'));
    const sourced = restricted.filter(hasSource).length;
    criteria.push({
      id: 'restricted-sourced', label: 'Banned and controlled sourced', pass: sourced === restricted.length,
      detail: `${sourced} of ${restricted.length} banned or controlled entries have a source`,
    });
    const ok = shown.filter((d) => {
      const e = entryOf(d);
      return e && e.status !== 'UNCONFIRMED' && hasSource(e);
    }).length;
    criteria.push({
      id: 'ruled-90', label: '90% ruled', pass: n > 0 && ok * 10 >= n * 9,
      detail: `${ok} of ${n} medicines ruled with a source`,
    });
  }
  return { pass: criteria.every((c) => c.pass), criteria };
}

export function formatGoLive(country, result) {
  const lines = [`Go-live check: ${country.name} (${country.code}), ${country.kind ?? 'full'}${country.hidden ? ', hidden' : ''}`];
  for (const c of result.criteria) lines.push(`  ${c.pass ? 'PASS' : 'FAIL'}  ${c.label}: ${c.detail}`);
  const failed = result.criteria.filter((c) => !c.pass).length;
  lines.push(
    result.pass
      ? 'Ready to show: set hidden: false in src/data/countries.ts.'
      : `Not ready: ${failed} of ${result.criteria.length} criteria fail.`,
  );
  return lines.join('\n');
}
