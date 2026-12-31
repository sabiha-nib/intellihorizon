#!/bin/bash
# Creates a fresh local Postgres database with every migration and runs the Postgres-backed unit tests.
# PG_URL defaults to a local server on :54329 (no password); the database is E2E_PG_DB (default ih_pgunit).
set -e
cd "$(dirname "$0")/.."
PG_URL=${PG_URL:-postgres://postgres@127.0.0.1:54329}
DB=${E2E_PG_DB:-ih_pgunit}
node -e "const pg=require('pg');(async()=>{const c=new pg.Client({connectionString:'$PG_URL/postgres'});await c.connect();await c.query('DROP DATABASE IF EXISTS $DB WITH (FORCE)');await c.query('CREATE DATABASE $DB');await c.end()})()"
DATABASE_URL=$PG_URL/$DB node scripts/pg-migrate.mjs supabase/migrations
DATABASE_URL=$PG_URL/$DB bun test tests/*.pg.test.ts
