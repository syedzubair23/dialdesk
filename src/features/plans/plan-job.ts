/**
 * A fixed plan keeps one backlog job on the books: created only when the lead has no open job and only if this
 * batch just wrote the plan (updated_at = at), plus its 'created' event (once per job).
 */
export function planJob(userId: string, leadId: number, today: string, at: string) {
  return [
    { sql: `INSERT INTO jobs (lead_id, scheduled_date, status, price, source, created_by, created_at, updated_at)
            SELECT p.lead_id, MAX(p.next_due_date, ?), 'backlog', p.price, 'plan', ?, ?, ? FROM service_plans p
             WHERE p.lead_id = ? AND p.updated_at = ?
               AND NOT EXISTS (SELECT 1 FROM jobs o WHERE o.lead_id = p.lead_id AND o.status IN ('backlog','assigned'))`,
      args: [today, userId, at, at, leadId, at] },
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
            SELECT j.id, ?, 'created', '{"source":"plan"}', ? FROM jobs j
             WHERE j.lead_id = ? AND j.source = 'plan' AND j.created_at = ?
               AND EXISTS (SELECT 1 FROM service_plans WHERE lead_id = ? AND updated_at = ?)
               AND NOT EXISTS (SELECT 1 FROM job_events e WHERE e.job_id = j.id AND e.kind = 'created')`,
      args: [userId, at, leadId, at, leadId, at] },
  ];
}
