import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
const savePlan = vi.fn();
const stopPlan = vi.fn();
const snoozePlan = vi.fn();
const logError = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/guard", () => ({ requireUser: async () => ({ id: "c1", name: "C", email: "c@x.pk", role: "caller" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true }));
vi.mock("@/lib/redact", () => ({ logError }));
vi.mock("@/features/plans/queries", () => ({ savePlan, stopPlan, snoozePlan }));

const { savePlanAction, stopPlanAction, snoozePlanAction } = await import("@/features/plans/actions");
const good = { leadId: 1, leadVersion: 0, kind: "fixed", intervalDays: 90, price: 3000, lastServiceDate: "2026-11-30" };

describe("plan actions", () => {
  beforeEach(() => {
    for (const m of [revalidatePath, savePlan, stopPlan, snoozePlan, logError]) m.mockReset();
  });

  it("maps invalid input to friendly messages", async () => {
    expect(await savePlanAction({ ...good, lastServiceDate: "2026-02-31" })).toEqual({ ok: false, error: "That date does not exist" });
    expect(await savePlanAction({ ...good, intervalDays: 3 })).toEqual({ ok: false, error: "Check the plan details" });
    expect(await savePlanAction({ ...good, kind: "weekly" })).toEqual({ ok: false, error: "Check the plan details" });
    expect(await savePlanAction({ ...good, price: 10_000_001 })).toEqual({ ok: false, error: "Check the plan details" });
    expect(await savePlanAction({ ...good, lastServiceDate: "yesterday" })).toEqual({ ok: false, error: "Check the plan details" });
    expect(await snoozePlanAction({ leadId: 1, planVersion: 0, until: "2026-13-01" })).toEqual({ ok: false, error: "That date does not exist" });
    expect(await stopPlanAction({ leadId: 1, planVersion: 0, reason: "  " })).toEqual({ ok: false, error: "Check the plan details" });
    expect(savePlan).not.toHaveBeenCalled();
  });

  it("passes the user and revalidates on success only", async () => {
    savePlan.mockResolvedValue({ ok: true });
    expect(await savePlanAction({ ...good, price: null })).toEqual({ ok: true });
    expect(savePlan.mock.calls[0][0]).toMatchObject({ id: "c1" });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    stopPlan.mockResolvedValue({ ok: true, openJobs: 1 });
    expect(await stopPlanAction({ leadId: 1, planVersion: 0, reason: "Moved" })).toEqual({ ok: true, openJobs: 1 });
    snoozePlan.mockResolvedValue({ ok: false, error: "x" });
    expect(await snoozePlanAction({ leadId: 1, planVersion: 0, until: "2026-12-31" })).toEqual({ ok: false, error: "x" });
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it("logs unexpected errors and hides them", async () => {
    savePlan.mockRejectedValue(new Error("boom"));
    expect(await savePlanAction(good)).toEqual({ ok: false, error: "Something went wrong" });
    expect(logError).toHaveBeenCalled();
  });
});
