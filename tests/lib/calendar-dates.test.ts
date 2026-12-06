import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isRealDate, localDate, weekStart, weekdayOf } from "@/lib/dates";

describe("isRealDate", () => {
  it("accepts real calendar dates in YYYY-MM-DD form", () => {
    expect(isRealDate("2028-02-29")).toBe(true);
  });
  it("rejects dates that do not exist", () => {
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2026-13-01")).toBe(false);
  });
  it("rejects values not in YYYY-MM-DD shape", () => {
    expect(isRealDate("26-1-1")).toBe(false);
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2028-01-31", 30)).toBe("2028-03-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("supports negative offsets", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("weekdayOf and weekStart", () => {
  it("returns 0 for Sunday through 6 for Saturday", () => {
    expect(weekdayOf("2026-11-30")).toBe(1);
  });
  it("returns the Monday of the same week", () => {
    expect(weekStart("2026-12-06")).toBe("2026-11-30");
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
  });
});

describe("daysBetween", () => {
  it("returns b minus a in days", () => {
    expect(daysBetween("2026-11-30", "2027-03-01")).toBe(91);
  });
});

describe("localDate", () => {
  it("uses the Karachi calendar day (UTC+5)", () => {
    expect(localDate(new Date("2026-11-30T18:30:00Z"))).toBe("2026-11-30"); // 23:30 Karachi
    expect(localDate(new Date("2026-11-30T19:00:00Z"))).toBe("2026-12-01");
  });
});
