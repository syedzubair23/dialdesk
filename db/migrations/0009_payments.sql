-- Money: append-only payments and worker hand-overs (whole currency units; corrections are negative rows with a note).
CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY, job_id INTEGER REFERENCES jobs(id),
  lead_id INTEGER NOT NULL REFERENCES leads(id), amount INTEGER NOT NULL CHECK (amount != 0),
  method TEXT NOT NULL,                       -- a key from dialdesk.config.ts payments.methods (checked by the app)
  collected_by_worker_id INTEGER REFERENCES workers(id), received_date TEXT NOT NULL, note TEXT,
  created_by TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_payments_lead ON payments(lead_id);
CREATE INDEX IF NOT EXISTS ix_payments_worker ON payments(collected_by_worker_id);
CREATE INDEX IF NOT EXISTS ix_payments_job ON payments(job_id);
CREATE TABLE IF NOT EXISTS handovers (id INTEGER PRIMARY KEY, worker_id INTEGER NOT NULL REFERENCES workers(id),
  amount INTEGER NOT NULL CHECK (amount != 0), received_by TEXT NOT NULL, received_date TEXT NOT NULL, note TEXT,
  created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_handovers_worker ON handovers(worker_id);
