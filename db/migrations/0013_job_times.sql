-- Exact job start time (team time zone HH:MM) and duration; slots stay for old rows only.
ALTER TABLE jobs ADD COLUMN start_time TEXT;
ALTER TABLE jobs ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 90;

UPDATE jobs SET
  duration_minutes = MIN(480, (CAST(substr((SELECT end_time FROM slots WHERE slots.id = jobs.slot_id), 1, 2) AS INTEGER) * 60
    + CAST(substr((SELECT end_time FROM slots WHERE slots.id = jobs.slot_id), 4, 2) AS INTEGER))
    - (CAST(substr((SELECT start_time FROM slots WHERE slots.id = jobs.slot_id), 1, 2) AS INTEGER) * 60
    + CAST(substr((SELECT start_time FROM slots WHERE slots.id = jobs.slot_id), 4, 2) AS INTEGER))),
  start_time = (SELECT start_time FROM slots WHERE slots.id = jobs.slot_id)
WHERE start_time IS NULL AND slot_id IS NOT NULL;

UPDATE jobs SET start_time = '09:00', duration_minutes = 90
WHERE start_time IS NULL AND status IN ('assigned', 'done');

CREATE INDEX IF NOT EXISTS ix_jobs_day_time ON jobs(scheduled_date, start_time);
