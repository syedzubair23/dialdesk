CREATE TABLE IF NOT EXISTS service_plans (lead_id INTEGER PRIMARY KEY REFERENCES leads(id),
  kind TEXT NOT NULL CHECK (kind IN ('fixed','flexible')), interval_days INTEGER NOT NULL CHECK (interval_days BETWEEN 7 AND 365),
  price INTEGER, last_service_date TEXT, next_due_date TEXT, active INTEGER NOT NULL DEFAULT 1, snoozed_until TEXT,
  stopped_reason TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS ix_plans_due ON service_plans(active, next_due_date);
