-- In-app notifications: one row per recipient. Event rows are written in the same batch as the change that causes
-- them; the daily notification sweep (scripts/notify.ts or /api/cron/notify) adds time-based rows (dedupe_key makes those once-only) and prunes old ones.
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user(id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  href TEXT,
  dedupe_key TEXT,
  created_at TEXT NOT NULL,
  read_at TEXT
);

CREATE INDEX IF NOT EXISTS ix_notifications_user ON notifications (user_id, read_at, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS ux_notifications_dedupe ON notifications (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
