// Backup/restore drill on LOCAL disposable databases only: export the test database, restore it into a fresh
// database built from the same migrations, re-export, and compare every table's checksum. Also proves the restore
// script refuses a Supabase URL.
import pg from "pg";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SRC = process.env.DATABASE_URL;
if (!SRC || !/127\.0\.0\.1|localhost/.test(SRC)) {
  console.error("local database only");
  process.exit(2);
}
const DST = SRC.replace(/\/[^/]+$/, "/restore_drill");
const admin = new pg.Client({ connectionString: SRC });
await admin.connect();
await admin.query("DROP DATABASE IF EXISTS restore_drill");
await admin.query("CREATE DATABASE restore_drill");
await admin.end();
const run = (cmd, url) =>
  execSync(cmd, { env: { ...process.env, DATABASE_URL: url }, encoding: "utf8" });
const results = [];
const check = (n, ok, x = "") => {
  results.push(!!ok);
  console.log(ok ? "PASS" : "FAIL", n, ok ? "" : x);
};
const A = "/tmp/drill-a",
  B = "/tmp/drill-b";
execSync(`rm -rf ${A} ${B}`);
console.log(run(`node scripts/db-export.mjs ${A}`, SRC).trim());
console.log(run("node scripts/pg-migrate.mjs supabase/migrations --fresh", DST).trim());
console.log(run(`node scripts/db-restore.mjs ${A}`, DST).trim());
console.log(run(`node scripts/db-export.mjs ${B}`, DST).trim());
const ma = JSON.parse(readFileSync(`${A}/manifest.json`, "utf8")),
  mb = JSON.parse(readFileSync(`${B}/manifest.json`, "utf8"));
const diff = Object.keys(ma.tables).filter(
  (t) => t !== "ih_migrations" && ma.tables[t].sha256 !== mb.tables[t]?.sha256,
);
const rows = Object.entries(ma.tables).reduce((n, [, v]) => n + v.rows, 0);
check(
  `every table's content is identical after restore (${Object.keys(ma.tables).length} tables, ${rows} rows)`,
  diff.length === 0,
  diff.join(","),
);
check(
  "the export contains real data (users and passages)",
  ma.tables.users.rows > 0 && ma.tables.passages.rows > 0,
);
// An export that sees no users or passages (e.g. a role hidden by row-level security) must fail, not "succeed".
const admin2 = new pg.Client({ connectionString: SRC }); await admin2.connect();
await admin2.query("DROP DATABASE IF EXISTS empty_drill"); await admin2.query("CREATE DATABASE empty_drill"); await admin2.end();
const EMPTY = SRC.replace(/\/[^/]+$/, "/empty_drill");
run("node scripts/pg-migrate.mjs supabase/migrations --fresh", EMPTY);
let emptyCode = 0;
try { run("node scripts/db-export.mjs /tmp/drill-empty", EMPTY); } catch (e) { emptyCode = e.status; }
check("an export that sees no users is refused (exit 6), not reported as a backup", emptyCode === 6, String(emptyCode));
let refused = false;
try {
  run(`node scripts/db-restore.mjs ${A}`, "postgres://x:y@db.example.supabase.co:5432/postgres");
} catch (e) {
  refused = e.status === 3;
}
check("the restore script refuses a Supabase (production) URL", refused);
const passed = results.filter(Boolean).length;
console.log(`SUMMARY ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
