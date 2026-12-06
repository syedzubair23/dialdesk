import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, settingsSchema } from "@/features/settings/settings";

describe("settingsSchema", () => {
  it("defaults are valid", () => expect(settingsSchema.parse(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS));

  it("defaults carry the day window and duration", () =>
    expect(DEFAULT_SETTINGS).toMatchObject({ dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 }));

  it.each([
    [{ defaultIntervalDays: 3 }],
    [{ remindDaysBefore: -1 }],
    [{ snoozeOptions: [] }],
    [{ cancelReasons: ["Weather"] }], // no "Other"
    [{ cancelReasons: ["Other", "other "] }], // duplicate after trim + lowercase
    [{ dayStart: "13:00" }],
    [{ dayEnd: "13:00" }],
    [{ dayStart: "07:10" }],
    [{ defaultDurationMinutes: 20 }],
    [{ defaultDurationMinutes: 500 }],
  ])("rejects %j", (patch) => expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...patch }).success).toBe(false));
});
