// Lists the migrations a database still needs. Read-only. Run it against production before each deploy: code that reads
// a column the database doesn't have breaks saved trips and the daily email jobs.
// Usage: npm run db:status   (uses DATABASE_URL_UNPOOLED, falling back to DATABASE_URL, from .env.local)
//   Production: DATABASE_URL_UNPOOLED='<owner connection string>' npm run db:status
// Exit codes: 0 up to date, 1 migrations pending or the check failed.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';
import { endpointOf, pendingMigrations } from './migrate/lib.mjs';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL (npm run db:status reads .env.local)');

const sql = neon(url);
const [{ found }] = await sql`select to_regclass('public.schema_migrations') is not null as found`;
const applied = found ? (await sql`select name from public.schema_migrations`).map((r) => r.name) : [];
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../db/migrations');
const pending = pendingMigrations(fs.readdirSync(dir), applied);

console.log(`database ${endpointOf(url)}: ${pending.length ? `${pending.length} pending` : 'up to date'}`);
for (const name of pending) console.log(`  ${name}`);
process.exitCode = pending.length ? 1 : 0;
