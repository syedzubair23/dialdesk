CREATE TABLE IF NOT EXISTS slots (id INTEGER PRIMARY KEY, label TEXT NOT NULL, start_time TEXT NOT NULL,
  end_time TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
INSERT INTO slots (id, label, start_time, end_time, sort) VALUES (1,'Morning','08:00','12:00',1),(2,'Afternoon','13:00','17:00',2)
  ON CONFLICT(id) DO NOTHING;
CREATE TABLE IF NOT EXISTS workers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, id_number TEXT,
  area TEXT, daily_rate INTEGER, notes TEXT, active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS worker_slots (worker_id INTEGER NOT NULL REFERENCES workers(id), weekday INTEGER NOT NULL
  CHECK (weekday BETWEEN 0 AND 6), slot_id INTEGER NOT NULL REFERENCES slots(id), PRIMARY KEY (worker_id, weekday, slot_id));
CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY, lead_id INTEGER NOT NULL REFERENCES leads(id),
  scheduled_date TEXT NOT NULL, slot_id INTEGER REFERENCES slots(id),
  status TEXT NOT NULL CHECK (status IN ('backlog','assigned','done','cancelled')),
  lead_worker_id INTEGER REFERENCES workers(id), helpers_needed INTEGER NOT NULL DEFAULT 0, price INTEGER,
  cancel_reason TEXT, cancel_note TEXT, done_date TEXT, done_at TEXT, confirmed_at TEXT,
  source TEXT NOT NULL CHECK (source IN ('booking','plan','manual')), created_by TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_jobs_day ON jobs(scheduled_date, slot_id);
CREATE INDEX IF NOT EXISTS ix_jobs_status ON jobs(status, scheduled_date);
CREATE INDEX IF NOT EXISTS ix_jobs_lead ON jobs(lead_id, status);
CREATE TABLE IF NOT EXISTS job_workers (job_id INTEGER NOT NULL REFERENCES jobs(id), worker_id INTEGER NOT NULL REFERENCES workers(id),
  role TEXT NOT NULL CHECK (role IN ('lead','helper')), PRIMARY KEY (job_id, worker_id));
CREATE INDEX IF NOT EXISTS ix_job_workers_worker ON job_workers(worker_id, job_id);
CREATE TABLE IF NOT EXISTS job_events (id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id), user_id TEXT NOT NULL,
  kind TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_job_events_job ON job_events(job_id, id);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Existing booked leads with a date become backlog jobs (spec rule 7). Safe to re-run after a partial failure:
-- a lead that already has a job is skipped.
INSERT INTO jobs (lead_id, scheduled_date, status, source, created_by, confirmed_at, created_at, updated_at)
  SELECT id, date(next_follow_up_at, '+5 hours'), 'backlog', 'booking', 'migration', updated_at, updated_at, updated_at
    FROM leads WHERE status = 'booked' AND next_follow_up_at IS NOT NULL AND dnc = 0
      AND NOT EXISTS (SELECT 1 FROM jobs j WHERE j.lead_id = leads.id);
UPDATE leads SET next_follow_up_at = NULL WHERE status = 'booked';
