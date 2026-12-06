import { describe, expect, it } from "vitest";
import { DURATIONS, QUARTER_HOURS, endOf, fromMinutes, isQuarter, localNowHHMM, overlaps, toMinutes } from "@/lib/time";

describe("time helpers", () => {
  it("converts between HH:MM and minutes", () => {
    expect(toMinutes("07:15")).toBe(435);
    expect(fromMinutes(435)).toBe("07:15");
  });
  it("endOf adds the duration", () => expect(endOf("11:30", 90)).toBe("13:00"));
  it("touching jobs don't overlap", () => expect(overlaps("08:00", 90, "09:30", 90)).toBe(false));
  it("intersecting jobs overlap", () => expect(overlaps("08:00", 90, "09:15", 30)).toBe(true));
  it("isQuarter wants 15-minute steps", () => {
    expect(isQuarter("08:10")).toBe(false);
    expect(isQuarter("08:15")).toBe(true);
  });
  it("lists every quarter hour of the day", () => {
    expect(QUARTER_HOURS).toHaveLength(96);
    expect([QUARTER_HOURS[0], QUARTER_HOURS[95]]).toEqual(["00:00", "23:45"]);
  });
  it("offers the duration choices with labels", () => {
    expect(DURATIONS.map((d) => d.value)).toEqual([30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480]);
    expect(DURATIONS.map((d) => d.label)).toEqual(["30 min", "45 min", "1 h", "1 h 15 min", "1 h 30 min", "2 h", "2 h 30 min",
      "3 h", "4 h", "5 h", "6 h", "8 h"]);
  });
  it("localNowHHMM reads Karachi wall-clock time", () => expect(localNowHHMM(new Date("2026-12-01T09:05:00Z"))).toBe("14:05"));
});
