import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { canTransition, checkAssignment, checkDoneDate, isPastTime, transitionError, workingRange } from "@/features/jobs/rules";
import { JOB_STATUSES, toJob, type JobStatus } from "@/features/jobs/types";

// 2026-11-30 is a Monday (weekday 1). 2026-12-07 is also a Monday; 2026-12-08 is a Tuesday.
const TODAY = "2026-11-30";
const MONDAY = "2026-12-07";
const TUESDAY = "2026-12-08";

type Args = Parameters<typeof checkAssignment>[0];

const MORNING_TO_AFTERNOON = () => ({ start: "08:00", end: "17:00" });
const worker = (name: string, over: Record<string, unknown> = {}) => ({
  name, active: true, slots: [], range: (wd: number) => (wd === 1 ? MORNING_TO_AFTERNOON() : null), ...over,
});
const OFF = "isn't working then. Tick 'Assign anyway' to override.";

function args(over: Partial<Args> = {}): Args {
  return {
    date: MONDAY, startTime: "09:00", durationMinutes: 60, window: null,
    leadWorkerId: 10, helperIds: [], today: TODAY, nowHHMM: "10:00", dayStart: "07:00", dayEnd: "20:00",
    workers: new Map([[10, worker("Ali")], [11, worker("Sara")]]),
    busy: new Set<number>(), allowOffDay: false,
    ...over,
  };
}

describe("checkAssignment", () => {
  it("returns null for a valid assignment", () => {
    expect(checkAssignment(args())).toBeNull();
  });

  it("rejects a date before today", () => {
    expect(checkAssignment(args({ date: addDays(TODAY, -1) }))).toBe("Pick today or a later date");
  });

  it("rejects a past time today", () => {
    expect(checkAssignment(args({ date: TODAY, startTime: "09:00", nowHHMM: "10:00" }))).toBe("Pick a time from now on");
  });

  it("allows a time from now on today", () => {
    const workers = new Map([[10, worker("Ali", { range: MORNING_TO_AFTERNOON })]]);
    expect(checkAssignment(args({ date: TODAY, startTime: "10:00", nowHHMM: "10:00", workers }))).toBeNull();
  });

  it("rejects a start that is not on a quarter hour", () => {
    expect(checkAssignment(args({ startTime: "09:10" }))).toBe("Use 15-minute steps");
  });

  it("rejects a job starting before the visible day", () => {
    expect(checkAssignment(args({ startTime: "06:45" }))).toBe("Keep the job between 07:00 and 20:00");
  });

  it("rejects a job ending after the visible day", () => {
    expect(checkAssignment(args({ startTime: "19:30", durationMinutes: 60 }))).toBe("Keep the job between 07:00 and 20:00");
  });

  it("allows a job ending exactly at day end", () => {
    expect(checkAssignment(args({ startTime: "19:00", durationMinutes: 60, allowOffDay: true }))).toBeNull();
  });

  it("rejects a job outside its time window", () => {
    const window = { start: "08:00", end: "12:00", label: "Morning" };
    expect(checkAssignment(args({ window, startTime: "11:30", durationMinutes: 60 }))).toBe(
      "This job must stay within Morning (08:00–12:00). Open it to change the time window.",
    );
  });

  it("allows a job that fills its window exactly", () => {
    const window = { start: "08:00", end: "12:00", label: "Morning" };
    expect(checkAssignment(args({ window, startTime: "08:00", durationMinutes: 240 }))).toBeNull();
  });

  it("rejects a lead worker who is also a helper", () => {
    expect(checkAssignment(args({ helperIds: [10] }))).toBe("The lead worker can't also be a helper");
  });

  it("collapses duplicate helper ids silently", () => {
    expect(checkAssignment(args({ helperIds: [11, 11] }))).toBeNull();
  });

  it("rejects an unknown worker", () => {
    expect(checkAssignment(args({ leadWorkerId: 99 }))).toBe("That worker no longer exists");
    expect(checkAssignment(args({ helperIds: [99] }))).toBe("That worker no longer exists");
  });

  it("rejects an inactive worker by name", () => {
    expect(checkAssignment(args({ workers: new Map([[10, worker("Ali", { active: false })]]) }))).toBe("Ali is inactive");
  });

  it("rejects a job that starts before the worker's range", () => {
    expect(checkAssignment(args({ startTime: "07:30" }))).toBe(`Ali ${OFF}`);
  });

  it("rejects a job that ends after the worker's range", () => {
    expect(checkAssignment(args({ startTime: "16:30" }))).toBe(`Ali ${OFF}`);
  });

  it("does not treat the lunch gap as off", () => {
    expect(checkAssignment(args({ startTime: "12:00", durationMinutes: 60 }))).toBeNull();
  });

  it("rejects a worker with no range that weekday", () => {
    expect(checkAssignment(args({ date: TUESDAY }))).toBe(`Ali ${OFF}`);
  });

  it("rejects an off-time helper by name", () => {
    const workers = new Map([[10, worker("Ali")], [11, worker("Sara", { range: () => null })]]);
    expect(checkAssignment(args({ workers, helperIds: [11] }))).toBe(`Sara ${OFF}`);
  });

  it("passes an off-time worker when allowOffDay is true", () => {
    expect(checkAssignment(args({ date: TUESDAY, allowOffDay: true }))).toBeNull();
  });

  it("rejects a busy lead worker", () => {
    expect(checkAssignment(args({ busy: new Set([10]) }))).toBe("Ali is already on a job then");
  });

  it("reports a busy helper by name", () => {
    expect(checkAssignment(args({ helperIds: [11], busy: new Set([11]) }))).toBe("Sara is already on a job then");
  });

  it("reports the past-date error before a later inactive-worker error", () => {
    const workers = new Map([[10, worker("Ali", { active: false })]]);
    expect(checkAssignment(args({ date: addDays(TODAY, -1), workers }))).toBe("Pick today or a later date");
  });
});

describe("workingRange", () => {
  const times = new Map([[1, { start_time: "08:00", end_time: "12:00" }], [2, { start_time: "13:00", end_time: "17:00" }]]);

  it("spans the earliest start to the latest end for the weekday", () => {
    const slots = [{ weekday: 1, slotId: 2 }, { weekday: 1, slotId: 1 }, { weekday: 2, slotId: 1 }];
    expect(workingRange(slots, times, 1)).toEqual({ start: "08:00", end: "17:00" });
    expect(workingRange(slots, times, 2)).toEqual({ start: "08:00", end: "12:00" });
  });

  it("is null when the weekday has no slots or the slot is unknown", () => {
    expect(workingRange([{ weekday: 1, slotId: 1 }], times, 3)).toBeNull();
    expect(workingRange([{ weekday: 1, slotId: 9 }], times, 1)).toBeNull();
  });
});

describe("isPastTime", () => {
  it("compares against the Karachi clock value it is given", () => {
    expect(isPastTime(TODAY, "14:00", TODAY, "15:00")).toBe(true);
    expect(isPastTime(TODAY, "15:00", TODAY, "15:00")).toBe(false);
    expect(isPastTime(addDays(TODAY, 1), "14:00", TODAY, "15:00")).toBe(false);
  });
});

describe("canTransition", () => {
  const allowed: Record<string, JobStatus[]> = {
    assign: ["backlog", "assigned"],
    unassign: ["assigned"],
    done: ["assigned"],
    undo_done: ["done"],
    cancel: ["backlog", "assigned"],
    reschedule: ["backlog", "assigned"],
  };
  const actions = Object.keys(allowed) as Array<keyof typeof allowed>;

  for (const action of actions) {
    for (const status of JOB_STATUSES) {
      const expected = allowed[action].includes(status);
      it(`${action} from ${status} is ${expected ? "allowed" : "refused"}`, () => {
        expect(canTransition(status, action as Parameters<typeof canTransition>[1])).toBe(expected);
      });
    }
  }
});

describe("transitionError", () => {
  it("names the current status", () => {
    expect(transitionError("done")).toBe("This job is done and can't be changed that way");
  });
});

describe("checkDoneDate", () => {
  it("rejects a done date in the future", () => {
    expect(checkDoneDate("2026-12-01", MONDAY, TODAY)).toBe("Done date can't be in the future");
  });

  it("accepts a done date equal to today", () => {
    expect(checkDoneDate(TODAY, TODAY, TODAY)).toBeNull();
  });

  it("accepts a done date earlier than scheduled (worker went early)", () => {
    expect(checkDoneDate("2026-12-03", MONDAY, "2026-12-05")).toBeNull();
  });

  it("accepts exactly 60 days before scheduled", () => {
    expect(checkDoneDate(addDays(MONDAY, -60), MONDAY, TODAY)).toBeNull();
  });

  it("rejects more than 60 days before scheduled", () => {
    expect(checkDoneDate(addDays(MONDAY, -61), MONDAY, TODAY)).toBe("Check the done date");
  });
});

describe("toJob", () => {
  it("parses JSON helper and phone lists and keeps nullable numbers null", () => {
    const job = toJob({
      id: "3", lead_id: "7", scheduled_date: MONDAY, slot_id: "1", status: "assigned",
      lead_worker_id: "10", helper_ids: "[11,12]", helpers_needed: "2", price: null,
      version: "1", lead_phones: "not json", lead_size: "5.5", lead_name: null,
    });
    expect(job.id).toBe(3);
    expect(job.slot_id).toBe(1);
    expect(job.lead_worker_id).toBe(10);
    expect(job.helper_ids).toEqual([11, 12]);
    expect(job.lead_phones).toEqual([]);
    expect(job.lead_size).toBe(5.5);
    expect(job.price).toBeNull();
  });

  it("maps a null helper list to an empty array", () => {
    expect(toJob({ id: 1, helper_ids: null, lead_phones: null }).helper_ids).toEqual([]);
  });
});
