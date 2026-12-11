#!/bin/bash
# Creates a fresh local Postgres database "wftest" with every migration and runs the Postgres-backed unit tests.
set -e
/home/user/pgport/pgstart.sh >/dev/null
BASE=postgres://postgres:local-test-only@127.0.0.1:54329
node -e "const pg=require('pg');(async()=>{const c=new pg.Client({connectionString:'$BASE/postgres'});await c.connect();await c.query('DROP DATABASE IF EXISTS wftest');await c.query('CREATE DATABASE wftest');await c.end()})()"
DATABASE_URL=$BASE/wftest node scripts/pg-migrate.mjs supabase/migrations > /tmp/wf-migrate.log 2>&1 || { tail -5 /tmp/wf-migrate.log; exit 1; }
tail -1 /tmp/wf-migrate.log
DATABASE_URL=$BASE/wftest $HOME/.bun/bin/bun test tests/*.pg.test.ts
