/** The migration files not yet recorded as applied, in the order they run. */
export function pendingMigrations(files, applied) {
  const done = new Set(applied);
  return files.filter((f) => f.endsWith('.sql') && !done.has(f)).sort();
}

/** The Neon endpoint ("ep-..."), so one branch is never mistaken for another. Never the user or password. */
export const endpointOf = (url) => new URL(url).hostname.split('.')[0].replace(/-pooler$/, '');
