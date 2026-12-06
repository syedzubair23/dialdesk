import { OFFICE } from "./form-schemas";

export type Collector = { value: string; label: string };
type Crew = { lead_worker_id: number | null; helper_ids: number[] };

/** Who can have collected a job's payment: its lead worker, then helpers, then the office. */
export function collectorsFor(job: Crew, workers: { id: number; name: string }[]): Collector[] {
  const ids = [...(job.lead_worker_id != null ? [job.lead_worker_id] : []), ...job.helper_ids];
  const name = (id: number) => workers.find((w) => w.id === id)?.name ?? `Worker ${id}`;
  return [...ids.map((id) => ({ value: String(id), label: name(id) })), { value: OFFICE, label: "Office" }];
}

/** The lead worker, or the office when nobody leads the job. */
export const defaultCollector = (collectors: Collector[]) => collectors[0].value;
