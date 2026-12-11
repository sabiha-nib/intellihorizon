-- Learning modules (additive only): study goals for the weekly plan and opt-in weekly leaderboard membership.
-- No existing table, column or row is changed.

-- A student's own study goals. One row per student; the weekly plan is rebuilt from this and the student's record.
CREATE TABLE IF NOT EXISTS study_goals (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  subjects TEXT NOT NULL DEFAULT '[]',
  minutes_per_day BIGINT NOT NULL CHECK (minutes_per_day BETWEEN 10 AND 240),
  exam_date TEXT CHECK (exam_date IS NULL OR exam_date ~ '^\d{4}-\d{2}-\d{2}$'),
  updated_at TEXT NOT NULL
);

-- Leaderboard membership is opt-in. Only the alias (never the name or username) and weekly XP are ever shown.
CREATE TABLE IF NOT EXISTS leaderboard_members (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  alias TEXT NOT NULL CHECK (length(alias) BETWEEN 3 AND 16),
  alias_key TEXT NOT NULL UNIQUE,
  grade BIGINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS leaderboard_members_grade ON leaderboard_members (grade);

-- Same access model as every other table (see 20261120070300_security.sql).
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ih_app') THEN CREATE ROLE ih_app NOLOGIN; END IF; END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON study_goals, leaderboard_members TO ih_app;
ALTER TABLE study_goals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON study_goals FROM anon, authenticated;
DROP POLICY IF EXISTS ih_app_all ON study_goals;
CREATE POLICY ih_app_all ON study_goals FOR ALL TO ih_app USING (true) WITH CHECK (true);
ALTER TABLE leaderboard_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON leaderboard_members FROM anon, authenticated;
DROP POLICY IF EXISTS ih_app_all ON leaderboard_members;
CREATE POLICY ih_app_all ON leaderboard_members FOR ALL TO ih_app USING (true) WITH CHECK (true);
