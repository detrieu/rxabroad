// Puts the rows from a scripts/backup.mjs file back into a database whose tables already exist (run db:migrate first).
// Rows already there, by primary key, are left alone, so running it twice is safe.
// Usage: npm run db:restore -- <backup file>   (target: DATABASE_URL_UNPOOLED, falling back to DATABASE_URL)
//   It refuses a backup taken from a different Neon endpoint than the target unless you add --any-target.

import fs from 'node:fs';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL (npm run db:restore reads .env.local)');
const file = process.argv[2];
if (!file || file.startsWith('--')) throw new Error('Usage: npm run db:restore -- <backup file>');

const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
const endpoint = new URL(url).hostname.split('.')[0].replace(/-pooler$/, '');
if (backup.endpoint !== endpoint && !process.argv.includes('--any-target')) {
  throw new Error(`This backup is from ${backup.endpoint}, not ${endpoint}. Add --any-target to restore it here anyway.`);
}

const sql = neon(url);
console.log(`restoring ${file} (taken ${backup.takenAt}) into ${endpoint}`);
for (const [table, rows] of Object.entries(backup.tables)) {
  if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error(`Unexpected table name: ${table}`);
  if (rows.length === 0) continue;
  // json_populate_recordset turns each JSON row back into the table's own column types (uuid, text[], timestamptz).
  const inserted = await sql.query(
    `insert into public.${table} select * from json_populate_recordset(null::public.${table}, $1::json)
      on conflict do nothing returning 1`,
    [JSON.stringify(rows)],
  );
  console.log(`  ${String(inserted.length).padStart(5)} of ${rows.length} restored  ${table}`);
}
