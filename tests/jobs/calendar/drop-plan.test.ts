import { describe, expect, it } from "vitest";
import { planDrop, planSelect } from "@/features/jobs/calendar/drop-plan";
import type { Job } from "@/features/jobs/types";

const job = (over: Partial<Job> = {}): Job => ({
  id: 7, lead_id: 1, scheduled_date: "2026-12-03", slot_id: null, start_time: "10:00", duration_minutes: 90, status: "assigned",
  lead_worker_id: 3, helper_ids: [], helpers_needed: 0, price: null, cancel_reason: null, cancel_note: null, done_date: null, done_at: null,
  confirmed_at: null, source: "manual", version: 4, lead_name: "Ali", lead_phones: [], lead_address: null, lead_size: 5, lead_region: null,
  lead_owner_id: null, ...over,
});
const ctx = { today: "2026-12-01", nowHHMM: "15:00", dayStart: "07:00", dayEnd: "19:00", window: null };
const morning = { start: "08:00", end: "12:00", label: "Morning" };
/** FullCalendar hands back wall-clock times as UTC Dates. */
const at = (iso: string) => new Date(`${iso}:00Z`);

describe("planDrop", () => {
  it("does nothing when the job lands where it was", () => {
    expect(planDrop(job(), { date: "2026-12-03", startTime: "10:00", durationMinutes: 90 }, ctx)).toEqual({ kind: "none" });
  });

  it("reschedules with the worker kept (the window and version go along)", () => {
    expect(planDrop(job({ slot_id: 2 }), { date: "2026-12-04", startTime: "11:15", durationMinutes: 120 }, ctx)).toEqual({
      kind: "reschedule",
      input: { jobId: 7, version: 4, date: "2026-12-04", slotId: 2, startTime: "11:15", durationMinutes: 120 },
    });
  });

  it("keeps a windowed job inside its window", () => {
    expect(planDrop(job({ slot_id: 1, start_time: "08:00" }), { date: "2026-12-03", startTime: "13:00", durationMinutes: 90 }, { ...ctx, window: morning }))
      .toEqual({ kind: "error", message: "This job must stay within Morning (08:00–12:00). Open it to change the time window." });
  });

  it("refuses ending after the visible day", () => {
    expect(planDrop(job(), { date: "2026-12-03", startTime: "18:00", durationMinutes: 90 }, ctx))
      .toEqual({ kind: "error", message: "Keep the job between 07:00 and 19:00" });
  });

  it("refuses a time already gone (Karachi clock)", () => {
    expect(planDrop(job(), { date: "2026-12-01", startTime: "14:00", durationMinutes: 90 }, ctx))
      .toEqual({ kind: "error", message: "Pick a time from now on" });
  });
});

describe("planSelect", () => {
  const sctx = { ...ctx, defaultDurationMinutes: 90 };

  it("a click (one snap cell) uses the default length", () => {
    expect(planSelect(at("2026-12-03T09:00"), at("2026-12-03T09:15"), sctx)).toEqual({ date: "2026-12-03", startTime: "09:00", durationMinutes: 90 });
  });

  it("a drag keeps its own length", () => {
    expect(planSelect(at("2026-12-03T09:00"), at("2026-12-03T11:30"), sctx)).toEqual({ date: "2026-12-03", startTime: "09:00", durationMinutes: 150 });
  });

  it("a click near the end of the day shortens the default to fit", () => {
    expect(planSelect(at("2026-12-03T18:15"), at("2026-12-03T18:30"), sctx)).toEqual({ date: "2026-12-03", startTime: "18:15", durationMinutes: 45 });
  });

  it("refuses more than 8 hours and spans across days", () => {
    expect(planSelect(at("2026-12-03T07:00"), at("2026-12-03T15:15"), sctx)).toEqual({ error: "Keep a job to 8 hours or less" });
    expect(planSelect(at("2026-12-03T09:00"), at("2026-12-04T10:00"), sctx)).toEqual({ error: "Keep the job within one day" });
  });

  it("refuses the past", () => {
    expect(planSelect(at("2026-12-01T14:00"), at("2026-12-01T14:15"), sctx)).toEqual({ error: "Pick a time from now on" });
    expect(planSelect(at("2026-11-30T10:00"), at("2026-11-30T10:15"), sctx)).toEqual({ error: "Pick today or a later date" });
  });
});
