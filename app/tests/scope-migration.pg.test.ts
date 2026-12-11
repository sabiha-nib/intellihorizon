// Migration 20261210120000_bangla_medium_only.sql against real rows: an English Version profile moves to Bangla
// Medium with its class kept and an ISO timestamp; Bangla and "other" profiles are untouched; English Version
// placeholder offerings go, Bangla Medium offerings stay. Run via tests/run-pg-unit.sh (fresh "wftest" database).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import pg from "pg";

const c = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "" });
const SQL = readFileSync(new URL("../supabase/migrations/20261210120000_bangla_medium_only.sql", import.meta.url), "utf8");
const T0 = "2026-11-01T00:00:00.000Z";

beforeAll(async () => {
  await c.connect();
  for (const [id, cur] of [["u-en", "nctb-english"], ["u-bn", "nctb-bangla"], ["u-ot", "other"]]) {
    await c.query("INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES ($1, $2, 'x', $3, $3)", [id, `${id}@example.com`, T0]);
    await c.query("INSERT INTO profiles (user_id, full_name, username, grade, curriculum, created_at, updated_at) VALUES ($1, 'Test', $2, 9, $3, $4, $4)", [id, id.replace("-", "_"), cur, T0]);
  }
  await c.query("INSERT INTO subject_offerings (grade, medium, subject_id, status) VALUES (7, 'english', 'science', 'books_not_supplied') ON CONFLICT DO NOTHING");
  await c.query(SQL);
});
afterAll(async () => { await c.end(); });

test("an English Version profile moves to Bangla Medium, keeps its class, gets an ISO timestamp", async () => {
  const r = (await c.query("SELECT grade, curriculum, updated_at FROM profiles WHERE user_id = 'u-en'")).rows[0];
  expect(r.curriculum).toBe("nctb-bangla");
  expect(Number(r.grade)).toBe(9);
  expect(r.updated_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  expect(r.updated_at > T0).toBe(true);
});
test("Bangla Medium and 'other' profiles are untouched", async () => {
  const rows = (await c.query("SELECT user_id, curriculum, updated_at FROM profiles WHERE user_id IN ('u-bn', 'u-ot') ORDER BY user_id")).rows;
  expect(rows.map((r) => [r.user_id, r.curriculum, r.updated_at])).toEqual([["u-bn", "nctb-bangla", T0], ["u-ot", "other", T0]]);
});
test("English Version offerings are removed; Bangla Medium offerings stay", async () => {
  const r = (await c.query("SELECT (SELECT COUNT(*) FROM subject_offerings WHERE medium = 'english')::int AS en, (SELECT COUNT(*) FROM subject_offerings WHERE medium = 'bangla')::int AS bn")).rows[0];
  expect(r.en).toBe(0);
  expect(r.bn).toBe(46);
});
test("re-running the migration changes nothing", async () => {
  const before = (await c.query("SELECT user_id, curriculum, updated_at FROM profiles ORDER BY user_id")).rows;
  await c.query(SQL);
  const after = (await c.query("SELECT user_id, curriculum, updated_at FROM profiles ORDER BY user_id")).rows;
  expect(after).toEqual(before);
});
