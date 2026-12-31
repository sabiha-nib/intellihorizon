#!/bin/bash
# Runs end-to-end suites, each against a fresh local Postgres database with every migration, the AI test doubles
# and the built Node server on :8787. Nothing here talks to a real provider or to production.
#
#   tests/support/run-e2e.sh [--build] [suite ...]      e.g. tests/support/run-e2e.sh --build e2e.quiz e2e.security
#   (no suites: every tests/e2e.*.mjs)
#
# Needs: a local Postgres (PG_URL, default postgres://postgres@127.0.0.1:54329), Node, Bun, and Playwright with Chromium
# (PLAYWRIGHT can point at its index.mjs). Logs go to $E2E_OUT (default ./e2e-logs); a summary is printed at the end.
set -u
APP="$(cd "$(dirname "$0")/../.." && pwd)"
PG_URL=${PG_URL:-postgres://postgres@127.0.0.1:54329}
DB=${E2E_DB:-ih_e2e}
OUT=${E2E_OUT:-$APP/e2e-logs}
mkdir -p "$OUT"
cd "$APP"
if [ "${1:-}" = "--build" ]; then shift; NITRO_PRESET=node-server bunx vite build > "$OUT/build.log" 2>&1 || { echo "BUILD FAILED (see $OUT/build.log)"; exit 1; }; fi
[ -f .output/server/index.mjs ] || { echo "No build: run with --build"; exit 1; }
node tests/support/fixtures.mjs > "$OUT/fixtures.log" 2>&1 || { echo "FIXTURES FAILED (see $OUT/fixtures.log)"; exit 1; }
suites=("$@"); [ ${#suites[@]} -eq 0 ] && suites=($(ls tests/e2e.*.mjs | xargs -n1 basename | sed 's/\.mjs$//'))

profile_for() { case "$1" in e2e.multi|e2e.eval|e2e.judge) echo multi ;; e2e.fallback) echo prodlike ;; *) echo default ;; esac; }
stop() { pkill -f "[.]output/server/index.mjs" 2>/dev/null; pkill -f "tests/[m]ock-ai.mjs" 2>/dev/null; pkill -f "tests/[m]ock-providers.mjs" 2>/dev/null; sleep 1; }
summary="$OUT/summary.txt"; : > "$summary"; failed=0
for t in "${suites[@]}"; do
  t=${t%.mjs}; stop
  node -e "const pg=require('pg');(async()=>{const c=new pg.Client({connectionString:'$PG_URL/postgres'});await c.connect();await c.query('DROP DATABASE IF EXISTS $DB WITH (FORCE)');await c.query('CREATE DATABASE $DB');await c.end()})()" \
    && DATABASE_URL="$PG_URL/$DB" node scripts/pg-migrate.mjs supabase/migrations --fresh > "$OUT/$t.migrate.log" 2>&1 \
    || { echo "$t MIGRATE FAILED" | tee -a "$summary"; failed=1; continue; }
  nohup node tests/mock-ai.mjs > "$OUT/$t.mock-ai.log" 2>&1 &
  nohup node tests/mock-providers.mjs > "$OUT/$t.mock-providers.log" 2>&1 &
  ( set -a; . "tests/support/profiles/$(profile_for "$t").env"; set +a
    export DATABASE_URL="$PG_URL/$DB" PORT=8787 HOST=127.0.0.1 NITRO_PORT=8787 NITRO_HOST=127.0.0.1
    nohup node .output/server/index.mjs > "$OUT/$t.server.log" 2>&1 & )
  up=0; for i in $(seq 1 40); do sleep 1; curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8787/ | grep -q 200 && up=1 && break; done
  [ $up = 1 ] || { echo "$t SERVER DOWN" | tee -a "$summary"; failed=1; continue; }
  start=$(date +%s)
  mkdir -p "$OUT/$t.shots"; E2E_SHOTS="$OUT/$t.shots" BASE=http://127.0.0.1:8787 DATABASE_URL="$PG_URL/$DB" timeout ${E2E_TIMEOUT:-900} node "tests/$t.mjs" > "$OUT/$t.log" 2>&1; code=$?
  p=$(grep -c '^PASS' "$OUT/$t.log"); f=$(grep -c '^FAIL' "$OUT/$t.log")
  if grep -q '^SKIP' "$OUT/$t.log"; then echo "$t SKIPPED: $(grep -m1 '^SKIP' "$OUT/$t.log" | cut -c6-)" | tee -a "$summary"; continue; fi
  # A suite passes only if it exits cleanly with no failed check.
  echo "$t exit=$code pass=$p fail=$f $(( $(date +%s) - start ))s" | tee -a "$summary"
  [ $code = 0 ] && [ $f = 0 ] || failed=1
done
stop
echo "---"; cat "$summary"
exit $failed
