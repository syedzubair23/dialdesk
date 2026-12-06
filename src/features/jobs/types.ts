export const JOB_STATUSES = ["backlog", "assigned", "done", "cancelled"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export type Job = {
  id: number; lead_id: number; scheduled_date: string; slot_id: number | null; start_time: string | null; duration_minutes: number; status: JobStatus;
  lead_worker_id: number | null; helper_ids: number[]; helpers_needed: number; price: number | null;
  cancel_reason: string | null; cancel_note: string | null; done_date: string | null; done_at: string | null;
  confirmed_at: string | null; source: string; version: number;
  lead_name: string | null; lead_phones: string[]; lead_address: string | null; lead_size: number | null; lead_region: string | null;
  lead_owner_id: string | null;
  /** Sum of this job's payments (0 when none). */
  paid?: number;
};

const nullableNumber = (value: unknown): number | null => (value == null ? null : Number(value));

function parseList(value: unknown): unknown[] {
  if (value == null) return [];
  try {
    const list = JSON.parse(String(value));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Database row → Job (JSON id/phone lists parsed, nullable numbers kept null). */
export function toJob(row: Record<string, unknown>): Job {
  return {
    ...(row as unknown as Job),
    id: Number(row.id),
    lead_id: Number(row.lead_id),
    slot_id: nullableNumber(row.slot_id),
    start_time: (row.start_time as string | null) ?? null,
    duration_minutes: Number(row.duration_minutes ?? 90),
    lead_worker_id: nullableNumber(row.lead_worker_id),
    helper_ids: parseList(row.helper_ids).map(Number),
    helpers_needed: Number(row.helpers_needed ?? 0),
    price: nullableNumber(row.price),
    paid: Number(row.paid ?? 0),
    version: Number(row.version ?? 0),
    lead_phones: parseList(row.lead_phones).map(String),
    lead_size: nullableNumber(row.lead_size),
    lead_region: (row.lead_region as string | null) ?? null,
  };
}
