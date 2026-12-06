import { describe, expect, it } from "vitest";
import { afterDone, firstDue, isSnoozed, reminderStarts, skipCycle } from "@/features/plans/rules";

describe("firstDue", () => {
  it("adds the interval to the last wash date", () => {
    expect(firstDue("2026-11-30", 90)).toBe("2027-02-28");
  });
});

describe("afterDone", () => {
  it("fixed plans put the next job on the next due date", () => {
    expect(afterDone({ kind: "fixed", interval_days: 90 }, "2026-11-30")).toEqual({
      nextDue: "2027-02-28",
      createJobOn: "2027-02-28",
    });
  });

  it("flexible plans only set the next due date and create no job", () => {
    expect(afterDone({ kind: "flexible", interval_days: 90 }, "2026-11-30")).toEqual({
      nextDue: "2027-02-28",
      createJobOn: null,
    });
  });
});

describe("reminderStarts", () => {
  it("starts the reminder window the given number of days before due", () => {
    expect(reminderStarts("2027-03-01", 3)).toBe("2027-02-26");
  });
});

describe("isSnoozed", () => {
  it("is not snoozed on the snooze end day", () => {
    expect(isSnoozed("2026-12-05", "2026-12-05")).toBe(false);
  });

  it("is snoozed before the snooze end day", () => {
    expect(isSnoozed("2026-12-05", "2026-12-04")).toBe(true);
  });

  it("is not snoozed when there is no snooze", () => {
    expect(isSnoozed(null, "2026-12-04")).toBe(false);
  });
});

describe("skipCycle", () => {
  it("counts from the next due date when it is still in the future", () => {
    expect(skipCycle("2027-02-28", 90, "2026-11-30")).toBe("2027-05-29");
  });

  it("counts from today when the plan is overdue", () => {
    expect(skipCycle("2026-11-01", 90, "2026-11-30")).toBe("2027-02-28");
  });
});
