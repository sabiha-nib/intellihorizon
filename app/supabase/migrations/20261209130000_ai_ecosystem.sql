-- AI ecosystem (additive only): agent run traces, the application-native workflow engine, and two optional signals
-- on attempts used by adaptive difficulty. No existing row is changed or removed.

-- Agent runs: one row per orchestrated task. idem_key makes a repeated request return the stored result.
CREATE TABLE IF NOT EXISTS agent_runs (
  id TEXT PRIMARY KEY,
  task_type TEXT NOT NULL,
  idem_key TEXT UNIQUE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  trace TEXT NOT NULL,
  result TEXT,
  model_calls BIGINT NOT NULL DEFAULT 0,
  ms BIGINT NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS agent_runs_user ON agent_runs (user_id, created_at);
CREATE INDEX IF NOT EXISTS agent_runs_task ON agent_runs (task_type, created_at);

-- Workflow events: every trigger is an event with a dedup key, so a repeated delivery never runs a workflow twice.
CREATE TABLE IF NOT EXISTS wf_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  dedup_key TEXT NOT NULL UNIQUE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wf_events_user ON wf_events (user_id, created_at);

-- Workflow runs: one per (workflow, event). Steps are recorded as they finish so an interrupted run resumes where it stopped.
CREATE TABLE IF NOT EXISTS wf_runs (
  id TEXT PRIMARY KEY,
  workflow TEXT NOT NULL,
  version BIGINT NOT NULL,
  event_id TEXT NOT NULL REFERENCES wf_events(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('running', 'waiting', 'awaiting_approval', 'succeeded', 'failed', 'dead', 'cancelled')),
  step_index BIGINT NOT NULL DEFAULT 0,
  state TEXT NOT NULL,
  attempts BIGINT NOT NULL DEFAULT 0,
  run_after TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workflow, event_id)
);
CREATE INDEX IF NOT EXISTS wf_runs_due ON wf_runs (status, run_after);
CREATE INDEX IF NOT EXISTS wf_runs_user ON wf_runs (user_id, created_at);
CREATE INDEX IF NOT EXISTS wf_runs_event_fk ON wf_runs (event_id);

CREATE TABLE IF NOT EXISTS wf_steps (
  run_id TEXT NOT NULL REFERENCES wf_runs(id) ON DELETE CASCADE,
  step_index BIGINT NOT NULL,
  step TEXT NOT NULL,
  status TEXT NOT NULL,
  output TEXT,
  ms BIGINT NOT NULL DEFAULT 0,
  attempt BIGINT NOT NULL DEFAULT 1,
  at TEXT NOT NULL,
  PRIMARY KEY (run_id, step_index, step, attempt)
);

-- Things workflows produce for the student: Mistake Replay entries, revision sessions, next-step recommendations,
-- tutor-session summaries. Each row says which run made it, so a re-run can't duplicate it.
CREATE TABLE IF NOT EXISTS wf_outputs (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES wf_runs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('mistake_replay', 'revision_session', 'recommendation', 'session_summary', 'intervention', 'chapter_completion', 'approval_request')),
  ref TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  due_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (run_id, kind, ref)
);
CREATE INDEX IF NOT EXISTS wf_outputs_user ON wf_outputs (user_id, kind, status);

-- Optional signals for adaptive difficulty. Null when the client didn't send them; never used as a measure of ability.
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS latency_ms BIGINT;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS hint_used BIGINT;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ih_app') THEN CREATE ROLE ih_app NOLOGIN; END IF; END $$;
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['agent_runs', 'wf_events', 'wf_runs', 'wf_steps', 'wf_outputs'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO ih_app', t);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM anon, authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS ih_app_all ON %I', t);
    EXECUTE format('CREATE POLICY ih_app_all ON %I FOR ALL TO ih_app USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
