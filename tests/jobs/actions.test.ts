import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
const logError = vi.fn();
const q = { assignJob: vi.fn(), unassignJob: vi.fn(), markJobDone: vi.fn(), cancelJob: vi.fn(), rescheduleJob: vi.fn(), createJob: vi.fn(),
  undoJobDone: vi.fn(), createAssignedJob: vi.fn() };
const listSlots = vi.fn();
let role = "admin";
let allowed = true;
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/guard", () => ({
  requireAdmin: async () => {
    if (role !== "admin") throw new Error("NEXT_REDIRECT");
    return { id: "a1", name: "A", email: "a@x.pk", role: "admin" };
  },
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => allowed }));
vi.mock("@/lib/redact", () => ({ logError }));
vi.mock("@/features/jobs/queries", () => q);
vi.mock("@/features/settings/queries", () => ({ listSlots }));

const { assign, unassign, markDone, undoDone, cancel, reschedule, addJob, createAssigned } = await import("@/features/jobs/actions");
const assignOk = { jobId: 1, version: 0, date: "2026-12-01", startTime: "08:00", durationMinutes: 90, slotId: null, leadWorkerId: 2,
  helperIds: [3], helpersNeeded: 1 };
const createOk = { leadId: 5, date: "2026-12-01", startTime: "10:15", durationMinutes: 45, slotId: 1, leadWorkerId: 2, helperIds: [],
  helpersNeeded: 0, price: null };
const calls = [
  ["assign", assign, assignOk, "assignJob"],
  ["unassign", unassign, { jobId: 1, version: 0 }, "unassignJob"],
  ["markDone", markDone, { jobId: 1, version: 0, doneDate: "2026-12-01" }, "markJobDone"],
  ["undoDone", undoDone, { jobId: 1, version: 1 }, "undoJobDone"],
  ["cancel", cancel, { jobId: 1, version: 0, reason: "Customer asked" }, "cancelJob"],
  ["reschedule", reschedule, { jobId: 1, version: 0, date: "2026-12-01", slotId: null }, "rescheduleJob"],
  ["addJob", addJob, { leadId: 5, date: "2026-12-01" }, "createJob"],
  ["createAssigned", createAssigned, createOk, "createAssignedJob"],
] as const;

describe("job actions", () => {
  beforeEach(() => {
    role = "admin"; allowed = true;
    revalidatePath.mockClear(); logError.mockClear(); listSlots.mockReset();
    Object.values(q).forEach((f) => f.mockReset());
  });

  it.each(calls)("%s refuses a caller before any query", async (_n, fn, input) => {
    role = "caller";
    await expect(fn(input)).rejects.toThrow("NEXT_REDIRECT");
    Object.values(q).forEach((f) => expect(f).not.toHaveBeenCalled());
  });

  it.each(calls)("%s: rate limit, success revalidates, failure and throw do not", async (_n, fn, input, query) => {
    listSlots.mockResolvedValue([]);
    allowed = false;
    expect(await fn(input)).toEqual({ ok: false, error: "Too many actions. Wait a minute." });
    allowed = true;
    q[query].mockResolvedValue({ ok: false, error: "x" });
    expect(await fn(input)).toEqual({ ok: false, error: "x" });
    expect(revalidatePath).not.toHaveBeenCalled();
    q[query].mockRejectedValue(new Error("boom"));
    expect(await fn(input)).toEqual({ ok: false, error: "Something went wrong" });
    expect(logError).toHaveBeenCalled();
    q[query].mockResolvedValue({ ok: true });
    expect(await fn(input)).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it("an impossible date wins over other problems", async () => {
    expect(await markDone({ jobId: 1, version: 0, doneDate: "2026-02-30" })).toEqual({ ok: false, error: "That date does not exist" });
    expect(await assign({ ...assignOk, date: "2026-02-30", helperIds: [1, 2, 3, 4, 5, 6] })).toEqual({ ok: false, error: "That date does not exist" });
    expect(q.markJobDone).not.toHaveBeenCalled();
  });

  it("other invalid input is a generic message", async () => {
    const bad = { ok: false, error: "Check the job details" };
    expect(await assign({ ...assignOk, helperIds: [1, 2, 3, 4, 5, 6] })).toEqual(bad);
    expect(await assign({ ...assignOk, helpersNeeded: 6 })).toEqual(bad);
    expect(await cancel({ jobId: 1, version: 0, reason: "  " })).toEqual(bad);
    expect(await cancel({ jobId: 1, version: 0, reason: "Other", note: "x".repeat(501) })).toEqual(bad);
    expect(await addJob({ leadId: 1, date: "26-12-01" })).toEqual(bad);
    expect(await addJob({ leadId: 1, date: "2026-12-01", price: 10_000_001 })).toEqual(bad);
    for (const startTime of ["08:10", "8:00", "24:00", undefined]) expect(await assign({ ...assignOk, startTime })).toEqual(bad);
    for (const durationMinutes of [0, 10, 495, 50, undefined]) expect(await assign({ ...assignOk, durationMinutes })).toEqual(bad);
    expect(await createAssigned({ ...createOk, startTime: undefined })).toEqual(bad);
    expect(await reschedule({ jobId: 1, version: 0, date: "2026-12-01", slotId: null, startTime: "09:05" })).toEqual(bad);
    expect(await addJob({ leadId: 1, date: "2026-12-01", startTime: "09:05" })).toEqual(bad);
    Object.values(q).forEach((f) => expect(f).not.toHaveBeenCalled());
  });

  it("passes times through to the queries", async () => {
    q.rescheduleJob.mockResolvedValue({ ok: true });
    q.createAssignedJob.mockResolvedValue({ ok: true, id: 7 });
    q.createJob.mockResolvedValue({ ok: true, id: 8 });
    listSlots.mockResolvedValue([{ id: 1 }]);
    await reschedule({ jobId: 1, version: 0, date: "2026-12-01", slotId: null, startTime: "09:15", durationMinutes: 60 });
    expect(q.rescheduleJob.mock.calls[0][1]).toMatchObject({ startTime: "09:15", durationMinutes: 60 });
    expect(await createAssigned(createOk)).toEqual({ ok: true, id: 7 });
    expect(q.createAssignedJob.mock.calls[0][1]).toMatchObject(createOk);
    await addJob({ leadId: 5, date: "2026-12-01", startTime: "11:00", durationMinutes: 30 });
    expect(q.createJob.mock.calls[0][1]).toMatchObject({ startTime: "11:00", durationMinutes: 30, source: "manual" });
  });

  it("addJob is manual, checks the slot, returns the id", async () => {
    q.createJob.mockResolvedValue({ ok: true, id: 9 });
    listSlots.mockResolvedValue([{ id: 1 }]);
    expect(await addJob({ leadId: 5, date: "2026-12-01", slotId: 1, price: 5000 })).toEqual({ ok: true, id: 9 });
    expect(q.createJob.mock.calls[0][1]).toMatchObject({ leadId: 5, slotId: 1, price: 5000, source: "manual" });
    expect(await addJob({ leadId: 5, date: "2026-12-01", slotId: 2 })).toEqual({ ok: false, error: "That slot is switched off" });
    expect(q.createJob).toHaveBeenCalledTimes(1);
  });
});
