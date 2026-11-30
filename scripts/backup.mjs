// Copies every row of every table in the public schema to a local JSON file. Run it before a migration or any risky
// change: Neon Free keeps only 6 hours of restore history, so a mistake noticed later can't be undone there.
// The schema lives in db/migrations, so rows are all scripts/restore.mjs needs.
// Usage: npm run db:backup   (uses DATABASE_URL_UNPOOLED, falling back to DATABASE_URL, from .env.local)
//   Production: DATABASE_URL_UNPOOLED='<owner connection string>' npm run db:backup
//
// Saved trips are health data, so backups go to ~/rxabroad-backups, readable only by you and outside synced
// folders, and each run deletes the ones older than 7 days.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL (npm run db:backup reads .env.local)');
const DIR = path.join(os.homedir(), 'rxabroad-backups');
const KEEP_DAYS = 7;

const sql = neon(url);
// The Neon endpoint ("ep-..."), so a backup is never mistaken for one from another branch.
const endpoint = new URL(url).hostname.split('.')[0].replace(/-pooler$/, '');
const tables = (await sql`select table_name from information_schema.tables
  where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`).map((r) => r.table_name);

const backup = { endpoint, takenAt: new Date().toISOString(), tables: {} };
for (const table of tables) {
  if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error(`Unexpected table name: ${table}`);
  backup.tables[table] = await sql.query(`select * from public.${table}`);
}

fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
const file = path.join(DIR, `${endpoint}-${backup.takenAt.replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify(backup), { mode: 0o600 });
console.log(`saved ${file}`);
for (const [table, rows] of Object.entries(backup.tables)) console.log(`  ${String(rows.length).padStart(5)}  ${table}`);

const cutoff = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
for (const name of fs.readdirSync(DIR)) {
  const old = path.join(DIR, name);
  if (!name.endsWith('.json') || fs.statSync(old).mtimeMs >= cutoff) continue;
  fs.rmSync(old);
  console.log(`deleted ${name} (older than ${KEEP_DAYS} days)`);
}
