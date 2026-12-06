// One row per lead: every reason is a candidate, the highest precedence per lead wins.
// Date arithmetic mirrors plans/rules.ts: date(due, '-N days') is reminderStarts(due, N).
// Parameters live in one CTE `p` so the same text serves the list and the count.
const OPEN_JOB = "status IN ('backlog','assigned')";
const PLAN_AWAKE = "p2.active = 1 AND NOT (p2.snoozed_until IS NOT NULL AND p.today < p2.snoozed_until)";
// Same arithmetic as plans/rules.ts: date(due, '-N days') <= today  <=>  due <= date(today, '+N days').
const WINDOW = "date(p.today, '+' || p.remind || ' days')";
// Owner rule, applied only to the few leads each source finds (u = the lead's owner row).
const BUCKET = `CASE WHEN l.owner_id = p.uid THEN 'mine'
  WHEN p.admin = 1 AND (l.owner_id IS NULL OR u.banned = 1) THEN 'unowned' END`;
const LEAD_OWNER = "JOIN leads l ON l.id = p2.lead_id AND l.dnc = 0 LEFT JOIN user u ON u.id = l.owner_id";

// Each source starts from its own index: ix_leads_followup, ix_jobs_status and ix_plans_due. Leads join by primary key.
const CANDIDATES = `
  SELECT l.id AS lead_id, 'mine' AS bucket, 1 AS rk, date(l.next_follow_up_at, p.zone) AS sk, l.next_follow_up_at AS due, NULL AS job_id
    FROM p JOIN leads l ON l.owner_id = p.uid AND l.next_follow_up_at <= p.end_iso AND l.dnc = 0
  UNION ALL
  SELECT l.id, ${BUCKET}, 2, j.scheduled_date, j.scheduled_date, j.id
    FROM p JOIN jobs j ON j.${OPEN_JOB} AND j.scheduled_date <= ${WINDOW} AND j.source = 'plan' AND j.confirmed_at IS NULL
    JOIN service_plans p2 ON p2.lead_id = j.lead_id AND ${PLAN_AWAKE} ${LEAD_OWNER}
  UNION ALL
  SELECT l.id, ${BUCKET}, 3, p2.next_due_date, p2.next_due_date, NULL
    FROM p JOIN service_plans p2 ON p2.active = 1 AND p2.next_due_date <= ${WINDOW} AND ${PLAN_AWAKE} ${LEAD_OWNER}
   WHERE NOT EXISTS (SELECT 1 FROM jobs j WHERE j.lead_id = l.id AND j.status != 'cancelled' AND j.scheduled_date >= p2.next_due_date)`;

const WINNERS = `
  WITH p(uid, admin, today, end_iso, remind, zone) AS (SELECT ?, ?, ?, ?, ?, ?),
  ranked AS (SELECT c.*, ROW_NUMBER() OVER (PARTITION BY c.lead_id ORDER BY c.rk, c.sk) AS pick FROM (${CANDIDATES}) c WHERE c.bucket IS NOT NULL)`;

export const LIST_SQL = `${WINNERS},
  limited AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY bucket ORDER BY sk, due, lead_id) AS place FROM ranked WHERE pick = 1)
  SELECT l.*, x.bucket AS _bucket, x.rk AS _rank, x.due AS _due, x.job_id AS _job_id,
    CASE WHEN x.rk > 1 THEN (SELECT version FROM service_plans WHERE lead_id = l.id) END AS _plan_version
    FROM limited x CROSS JOIN leads l ON l.id = x.lead_id WHERE x.place <= 200 ORDER BY x.sk, x.due, x.lead_id`;

export const COUNT_SQL = `${WINNERS} SELECT COUNT(*) AS n FROM ranked WHERE pick = 1`;
