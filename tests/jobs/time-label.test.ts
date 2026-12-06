import { describe, expect, it } from "vitest";
import { jobTimeLabel } from "@/features/jobs/time-label";

const slots = [{ id: 1, label: "Morning" }];

describe("jobTimeLabel", () => {
  it("shows a timed job's exact span", () => {
    expect(jobTimeLabel({ start_time: "09:00", duration_minutes: 90, slot_id: 1 }, slots)).toBe("09:00–10:30");
  });
  it("falls back to the window for an untimed job, then says it has no time", () => {
    expect(jobTimeLabel({ start_time: null, duration_minutes: 90, slot_id: 1 }, slots)).toBe("Morning");
    expect(jobTimeLabel({ start_time: null, duration_minutes: 90, slot_id: null }, slots)).toBe("No time yet");
  });
});
