// Restores an export from db-export.mjs into a DISPOSABLE database whose schema was created from the same migrations.
// It refuses any Supabase host: restoring is never done against production from this script. Usage:
//   DATABASE_URL=<disposable db> node scripts/db-restore.mjs <export-dir>
import pg from "pg";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const dir = process.argv[2];
const url = process.env.DATABASE_URL ?? "";
if (!dir || !url) {
  console.error("usage: DATABASE_URL=<disposable> node scripts/db-restore.mjs <export-dir>");
  process.exit(2);
}
if (/supabase\.(co|com)|pooler\./i.test(url)) {
  console.error(
    "REFUSED: this looks like a Supabase (production) database. Restore only into a disposable database.",
  );
  process.exit(3);
}
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, "utf8"));
const c = new pg.Client({ connectionString: url });
await c.connect();
const have = new Set(
  (await c.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")).rows.map(
    (r) => r.tablename,
  ),
);
const missing = Object.keys(manifest.tables).filter((t) => !have.has(t));
if (missing.length) {
  console.error(
    "Schema mismatch: apply the same migrations first. Missing tables:",
    missing.join(", "),
  );
  process.exit(4);
}
await c.query("BEGIN");
// Triggers (including publish guards) and foreign keys are not re-checked for rows that were valid when exported.
await c.query("SET LOCAL session_replication_role = replica");
const tables = Object.keys(manifest.tables).filter((t) => t !== "ih_migrations");
await c.query(`TRUNCATE ${tables.map((t) => `public."${t}"`).join(", ")} RESTART IDENTITY CASCADE`);
for (const t of tables) {
  const body = readFileSync(`${dir}/${t}.ndjson`, "utf8");
  if (createHash("sha256").update(body).digest("hex") !== manifest.tables[t].sha256) {
    await c.query("ROLLBACK");
    console.error(`CHECKSUM MISMATCH in ${t}; nothing restored.`);
    process.exit(5);
  }
  const rows = body.split("\n").filter(Boolean);
  // Generated columns (e.g. the full-text search column) are rebuilt by Postgres, not restored.
  const cols = (
    await c.query(
      "SELECT a.attname FROM pg_attribute a WHERE a.attrelid = $1::regclass AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = '' ORDER BY a.attnum",
      [`public."${t}"`],
    )
  ).rows
    .map((r) => `"${r.attname}"`)
    .join(", ");
  for (let i = 0; i < rows.length; i += 500) {
    await c.query(
      `INSERT INTO public."${t}" (${cols}) OVERRIDING SYSTEM VALUE SELECT ${cols} FROM json_populate_recordset(NULL::public."${t}", $1::json)`,
      [`[${rows.slice(i, i + 500).join(",")}]`],
    );
  }
}
// Identity sequences continue after the restored ids.
const seqs = (
  await c.query(
    `SELECT c.relname AS t, a.attname AS col FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND a.attidentity IN ('a','d')`,
  )
).rows;
for (const s of seqs)
  await c.query(
    `SELECT setval(pg_get_serial_sequence('public."${s.t}"', '${s.col}'), COALESCE((SELECT MAX("${s.col}") FROM public."${s.t}"), 0) + 1, false)`,
  );
await c.query("COMMIT");
let bad = 0;
for (const t of tables) {
  const n = Number((await c.query(`SELECT COUNT(*) AS n FROM public."${t}"`)).rows[0].n);
  if (n !== manifest.tables[t].rows) {
    bad++;
    console.error(`COUNT MISMATCH ${t}: ${n} vs ${manifest.tables[t].rows}`);
  }
}
console.log(
  bad
    ? `RESTORED WITH ${bad} MISMATCHES`
    : `RESTORED ${tables.length} tables; every row count matches the manifest`,
);
await c.end();
process.exit(bad ? 1 : 0);
