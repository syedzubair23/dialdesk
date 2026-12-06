import { describe, expect, it } from "vitest";
import { scheduleHref, weekFilters } from "@/features/jobs/calendar/filters";

describe("week filters in the URL", () => {
  it("reads ?workers=1,2&region=MEPCO, ignoring junk", () => {
    expect(weekFilters(new URLSearchParams("workers=1,2&region=MEPCO"))).toEqual({ workers: new Set([1, 2]), region: "MEPCO" });
    expect(weekFilters(new URLSearchParams("workers=x,,3&region=NOPE"))).toEqual({ workers: new Set([3]), region: null });
    expect(weekFilters(new URLSearchParams(""))).toEqual({ workers: null, region: null });
    expect(weekFilters(new URLSearchParams("workers="))).toEqual({ workers: null, region: null });
  });

  it("changes one param and keeps the rest", () => {
    const now = new URLSearchParams("view=week&date=2026-11-30&region=MEPCO&job=4");
    expect(scheduleHref(now, { workers: "1,2" })).toBe("/admin/schedule?view=week&date=2026-11-30&region=MEPCO&job=4&workers=1%2C2");
    expect(scheduleHref(now, { region: null, date: "2026-12-07" })).toBe("/admin/schedule?view=week&date=2026-12-07&job=4");
  });
});
