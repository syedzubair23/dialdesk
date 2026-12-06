import { describe, expect, it } from "vitest";
import { toScheduleWorker } from "@/features/workers/schedule-worker";

describe("toScheduleWorker", () => {
  it("keeps what the schedule shows and drops CNIC, daily rate, notes and version", () => {
    const full = { id: 1, name: "Akram", phone: "0300-1234567", id_number: "35202-1234567-1", area: "DHA", region: "LESCO", daily_rate: 1500,
      notes: "private", active: true, version: 4, slots: [{ weekday: 1, slotId: 1 }] };
    expect(toScheduleWorker(full)).toEqual({ id: 1, name: "Akram", phone: "0300-1234567", area: "DHA", region: "LESCO", active: true,
      slots: [{ weekday: 1, slotId: 1 }] });
  });
});
