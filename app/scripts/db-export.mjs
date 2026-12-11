// Logical export of every public table to one NDJSON file per table, plus a manifest with row counts and SHA-256s.
// Read-only: it only runs SELECTs in a READ ONLY transaction. Usage:
//   DATABASE_URL=... node scripts/db-export.mjs <out-dir>
// Supabase Free projects get no automatic backups (Supabase docs), so run this on a schedule from a trusted machine
// and keep the output off-site and encrypted: it contains student accounts and progress.
import pg from "pg";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2];
if (!out || !process.env.DATABASE_URL) {
  console.error("usage: DATABASE_URL=... node scripts/db-export.mjs <out-dir>");
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
const tables = (
  await c.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename")
).rows.map((r) => r.tablename);
const manifest = { exportedAt: new Date().toISOString(), migrations: [], tables: {} };
try {
  manifest.migrations = (await c.query("SELECT name FROM ih_migrations ORDER BY name")).rows.map(
    (r) => r.name,
  );
} catch {
  /* not tracked */
}
for (const t of tables) {
  // Sorted so the same data always gives the same checksum.
  const rows = (await c.query(`SELECT row_to_json(x)::text AS j FROM public."${t}" x`)).rows
    .map((r) => r.j)
    .sort();
  const body = rows.join("\n") + (rows.length ? "\n" : "");
  writeFileSync(`${out}/${t}.ndjson`, body);
  manifest.tables[t] = {
    rows: rows.length,
    sha256: createHash("sha256").update(body).digest("hex"),
  };
}
await c.query("COMMIT");
// A role that row-level security hides rows from would "succeed" with empty tables: refuse that.
if (!process.argv.includes("--allow-empty") && (!manifest.tables.users?.rows || !manifest.tables.passages?.rows)) {
  console.error("REFUSED: users or passages exported 0 rows. The role probably can't see rows through row-level security (it needs BYPASSRLS, or use the owner connection). Nothing usable was exported.");
  process.exit(6);
}
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest, null, 2));
console.log(
  `EXPORTED ${tables.length} tables, ${Object.values(manifest.tables).reduce((n, x) => n + x.rows, 0)} rows to ${out}`,
);
await c.end();
