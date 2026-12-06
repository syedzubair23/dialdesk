// Money aggregates. Per-lead sums start from done jobs and payments (indexed by lead), never from all leads.

/** Charged = done job prices (NULL counts 0); paid = payments. Arg: 1 to keep only customers who owe. */
export const BALANCES_SQL = `WITH charged AS (
    SELECT lead_id, SUM(COALESCE(price, 0)) AS total FROM jobs WHERE status = 'done' GROUP BY lead_id),
  paid AS (SELECT lead_id, SUM(amount) AS total FROM payments GROUP BY lead_id),
  ids AS (SELECT lead_id FROM charged UNION SELECT lead_id FROM paid)
SELECT ids.lead_id, l.name, COALESCE(c.total, 0) AS charged, COALESCE(p.total, 0) AS paid
  FROM ids JOIN leads l ON l.id = ids.lead_id
  LEFT JOIN charged c ON c.lead_id = ids.lead_id LEFT JOIN paid p ON p.lead_id = ids.lead_id
 WHERE ? = 0 OR COALESCE(c.total, 0) > COALESCE(p.total, 0)
 ORDER BY COALESCE(c.total, 0) - COALESCE(p.total, 0) DESC, ids.lead_id`;

/** Collected by the worker minus handed over, for every worker. */
export const HOLDINGS_SQL = `SELECT w.id, w.name, COALESCE(c.total, 0) AS collected, COALESCE(h.total, 0) AS handed_over
  FROM workers w
  LEFT JOIN (SELECT collected_by_worker_id AS worker_id, SUM(amount) AS total FROM payments
              WHERE collected_by_worker_id IS NOT NULL GROUP BY collected_by_worker_id) c ON c.worker_id = w.id
  LEFT JOIN (SELECT worker_id, SUM(amount) AS total FROM handovers GROUP BY worker_id) h ON h.worker_id = w.id
 ORDER BY COALESCE(c.total, 0) - COALESCE(h.total, 0) DESC, w.name COLLATE NOCASE, w.id`;

/** One worker's holding. Args: workerId, workerId. */
export const HOLDING_OF = `(COALESCE((SELECT SUM(amount) FROM payments WHERE collected_by_worker_id = ?), 0)
  - COALESCE((SELECT SUM(amount) FROM handovers WHERE worker_id = ?), 0))`;
