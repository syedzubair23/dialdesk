import { describe, expect, it } from "vitest";
import { dayHeaderCounts, initials, jobEvents, offBackground, soloWorker, visibleHours } from "@/features/jobs/calendar/events";
import type { Job } from "@/features/jobs/types";

const job = (over: Partial<Job>): Job => ({
  id: 1, lead_id: 10, scheduled_date: "2026-12-01", slot_id: null, start_time: "10:00", duration_minutes: 90, status: "assigned",
  lead_worker_id: 1, helper_ids: [], helpers_needed: 0, price: null, cancel_reason: null, cancel_note: null, done_date: null,
  done_at: null, confirmed_at: null, source: "manual", version: 1, lead_name: "Ali Khan", lead_phones: [], lead_address: null,
  lead_size: 10, lead_region: "MEPCO", lead_owner_id: null, ...over,
});
const workers = [{ id: 1, name: "Akram Khan" }, { id: 2, name: "Bilal" }, { id: 3, name: "Sana Ali" }];

describe("initials", () => {
  it("takes first and last word initials, or the first two letters of one word", () => {
    expect(initials("Akram Khan")).toBe("AK");
    expect(initials("Bilal")).toBe("BI");
    expect(initials("  muhammad ali   raza ")).toBe("MR");
  });
});

describe("jobEvents", () => {
  it("shows only timed, non-cancelled jobs", () => {
    const list = jobEvents([job({ id: 1 }), job({ id: 2, start_time: null, status: "backlog" }), job({ id: 3, status: "cancelled" })], workers, null);
    expect(list.map((e) => e.extendedProps?.jobId)).toEqual([1]);
  });

  it("builds wall-clock times, the initials title and the status class", () => {
    const [e] = jobEvents([job({})], workers, null);
    expect(e).toMatchObject({
      id: "job:1", start: "2026-12-01T10:00:00", end: "2026-12-01T11:30:00",
      title: "AK · Ali Khan · 10 kW · Assigned", className: "job-assigned", color: "#E2DDFD", contrastColor: "#5B1880", editable: true, extendedProps: { jobId: 1 },
    });
  });

  it("adds the helper count and leaves out what is missing", () => {
    expect(jobEvents([job({ helper_ids: [2, 3] })], workers, null)[0].title).toBe("AK · Ali Khan · 10 kW · Assigned · +2");
    expect(jobEvents([job({ lead_worker_id: null, status: "backlog", lead_size: null })], workers, null)[0].title).toBe("Ali Khan · Backlog");
  });

  it("only assigned jobs are editable", () => {
    expect(jobEvents([job({ status: "done" })], workers, null)[0].editable).toBe(false);
    expect(jobEvents([job({ status: "backlog" })], workers, null)[0].editable).toBe(false);
  });

  it("the worker filter matches the lead or a helper", () => {
    const jobs = [job({ id: 1, lead_worker_id: 1 }), job({ id: 2, lead_worker_id: 2, helper_ids: [3] }), job({ id: 3, lead_worker_id: 2 })];
    expect(jobEvents(jobs, workers, new Set([3])).map((e) => e.extendedProps?.jobId)).toEqual([2]);
    expect(jobEvents(jobs, workers, new Set([1, 2])).map((e) => e.extendedProps?.jobId)).toEqual([1, 2, 3]);
  });
});

// 2026-11-30 is a Monday (weekday 1). Akram works Mon–Sat 08:00–17:00, Bilal only Mondays 08:00–12:00, Sana never.
const ranges: Record<number, (weekday: number) => { start: string; end: string } | null> = {
  1: (d) => (d === 0 ? null : { start: "08:00", end: "17:00" }),
  2: (d) => (d === 1 ? { start: "08:00", end: "12:00" } : null),
  3: () => null,
};
const rangeFor = (w: { id: number }, weekday: number) => ranges[w.id](weekday);

describe("dayHeaderCounts", () => {
  it("counts who works each day and names who is off", () => {
    const counts = dayHeaderCounts(workers, "2026-11-30", rangeFor);
    expect(Object.keys(counts)).toHaveLength(7);
    expect(counts["2026-11-30"]).toEqual({ working: 2, total: 3, off: ["Sana Ali"] });
    expect(counts["2026-12-01"]).toEqual({ working: 1, total: 3, off: ["Bilal", "Sana Ali"] });
    expect(counts["2026-12-06"]).toEqual({ working: 0, total: 3, off: ["Akram Khan", "Bilal", "Sana Ali"] });
  });

  it("gives no line at all when there are no workers (never '0 of 0 working')", () => {
    expect(dayHeaderCounts([], "2026-11-30", rangeFor)).toEqual({});
  });
});

describe("offBackground", () => {
  it("blocks the hours outside the worker's range, and whole days off", () => {
    const blocks = offBackground(workers[1], "2026-11-30", rangeFor, "07:00", "19:00");
    expect(blocks.filter((b) => String(b.start).startsWith("2026-11-30"))).toEqual([
      expect.objectContaining({ start: "2026-11-30T07:00:00", end: "2026-11-30T08:00:00", display: "background", title: "Off" }),
      expect.objectContaining({ start: "2026-11-30T12:00:00", end: "2026-11-30T19:00:00", display: "background", title: "Off" }),
    ]);
    expect(blocks.filter((b) => String(b.start).startsWith("2026-12-01"))).toEqual([
      expect.objectContaining({ start: "2026-12-01T07:00:00", end: "2026-12-01T19:00:00" }),
    ]);
    expect(blocks).toHaveLength(8);
  });

  it("has nothing for a range that covers the visible day", () => {
    const all = () => ({ start: "07:00", end: "19:00" });
    expect(offBackground(workers[0], "2026-11-30", all, "07:00", "19:00")).toEqual([]);
  });
});

describe("soloWorker", () => {
  it("is the one filtered worker, else null (off blocks only show for one worker)", () => {
    expect(soloWorker(new Set([2]), workers)).toEqual(workers[1]);
    expect(soloWorker(new Set([1, 2]), workers)).toBeNull();
    expect(soloWorker(null, workers)).toBeNull();
    expect(soloWorker(new Set([99]), workers)).toBeNull();
  });
});

describe("visibleHours", () => {
  it("is the working day, widened to fit jobs outside it (cancelled ones don't count)", () => {
    expect(visibleHours([job({})], "07:00", "19:00")).toEqual({ start: "07:00", end: "19:00" });
    expect(visibleHours([job({ start_time: "06:15", duration_minutes: 60 }), job({ id: 2, start_time: "18:30", duration_minutes: 120 }),
      job({ id: 3, start_time: "05:00", status: "cancelled" })], "07:00", "19:00")).toEqual({ start: "06:15", end: "20:30" });
  });
});
