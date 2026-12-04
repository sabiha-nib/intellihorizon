// Usage: DATABASE_URL=postgres://... bun scripts/content/apply-sql-pg.ts <file.sql> [more.sql ...]
// Applies an import file written by import-pack.ts (SQLite/D1 dialect) to Postgres, one transaction per file, using
// the app's own SQL translator. The files are idempotent, so running one twice changes nothing the second time.
import { readFileSync } from "node:fs";
import pg from "pg";

import { translate } from "../../src/lib/db/translate";

/** Splits on semicolons outside single-quoted literals ('' escapes) and outside -- comments. */
export function statements(sql: string): string[] {
  const out: string[] = [];
  let cur = "", inStr = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (!inStr && ch === "-" && sql[i + 1] === "-") { const nl = sql.indexOf("\n", i); i = nl < 0 ? sql.length : nl; cur += "\n"; continue; }
    if (ch === "'") { if (inStr && sql[i + 1] === "'") { cur += "''"; i++; continue; } inStr = !inStr; }
    if (ch === ";" && !inStr) { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

if (import.meta.main) await main();

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error("DATABASE_URL is required"); process.exit(2); }
  const files = process.argv.slice(2);
  const client = new pg.Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
  await client.connect();
  let failed = 0;
  for (const f of files) {
    const stmts = statements(readFileSync(f, "utf8"));
    try {
      await client.query("BEGIN");
      for (const s of stmts) await client.query(translate(s));
      await client.query("COMMIT");
      console.log(`${f}: ${stmts.length} statements applied`);
    } catch (e) {
      await client.query("ROLLBACK").catch(() => undefined);
      failed++;
      console.error(`${f}: rolled back: ${(e as Error).message}`);
    }
  }
  await client.end();
  process.exit(failed ? 1 : 0);
}
