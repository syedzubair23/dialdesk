import type { Worker } from "./queries";

/** What the schedule's client components need about a worker. No CNIC, daily rate or notes reach the browser. */
export type ScheduleWorker = Pick<Worker, "id" | "name" | "phone" | "area" | "region" | "active" | "slots">;

export function toScheduleWorker(w: Worker): ScheduleWorker {
  return { id: w.id, name: w.name, phone: w.phone, area: w.area, region: w.region, active: w.active, slots: w.slots };
}
