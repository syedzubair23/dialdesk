import { describe, expect, it } from "vitest";
import { formatWorks, weekdayRanges } from "@/features/workers/format";

const slots = [{ id: 1, label: "Morning" }, { id: 2, label: "Afternoon" }];
const days = (ds: number[], ids = [1, 2]) => ds.flatMap((weekday) => ids.map((slotId) => ({ weekday, slotId })));

describe("weekdayRanges", () => {
  it("compresses runs of three or more", () => expect(weekdayRanges([1, 2, 3, 4, 5, 6])).toBe("Mon–Sat"));
  it("lists scattered days", () => expect(weekdayRanges([5, 1, 3])).toBe("Mon, Wed, Fri"));
  it("keeps two adjacent days as a list", () => expect(weekdayRanges([1, 2])).toBe("Mon, Tue"));
  it("puts Sunday last", () => expect(weekdayRanges([6, 0])).toBe("Sat, Sun"));
});

describe("formatWorks", () => {
  it("combines days and slot labels", () => expect(formatWorks(days([1, 2, 3, 4, 5, 6]), slots)).toBe("Mon–Sat · Morning, Afternoon"));
  it("shows only the slots used", () => expect(formatWorks(days([1, 3, 5], [2]), slots)).toBe("Mon, Wed, Fri · Afternoon"));
  it("says so when there are none", () => expect(formatWorks([], slots)).toBe("No slots set"));
});
