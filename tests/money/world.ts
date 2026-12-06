import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { world } from "../jobs/world";

export { NOW, TODAY, admin } from "../jobs/world";

/** Two leads, three workers, and a done Rs 3,000 job for lead A with Akram (lead) and Bilal (helper) on it. */
export async function moneyWorld() {
  const w = await world();
  const job = await addJob({ lead_id: w.leadA, status: "done", price: 3000, lead_worker_id: w.akram, done_date: "2026-11-29" });
  await testDb().run("INSERT INTO job_workers (job_id, worker_id, role) VALUES (?,?,'lead'),(?,?,'helper')", [job, w.akram, job, w.bilal]);
  return { ...w, job };
}

export const count = async (table: string) => Number((await testDb().get(`SELECT COUNT(*) AS n FROM ${table}`)).n);
