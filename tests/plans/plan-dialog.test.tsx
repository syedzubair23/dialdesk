// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { polyfillSelect } from "../jobs/dom";

const savePlanAction = vi.fn(async (): Promise<{ ok: boolean; error?: string }> => ({ ok: true }));
vi.mock("@/features/plans/actions", () => ({ savePlanAction, stopPlanAction: vi.fn(), snoozePlanAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { PlanDialog } = await import("@/features/plans/components/plan-dialog");

const plan = { lead_id: 5, kind: "fixed" as const, interval_days: 60, price: 2500, last_service_date: "2030-02-01", next_due_date: "2030-04-02",
  active: true, snoozed_until: null, stopped_reason: null, version: 3 };
const base = { open: true, onOpenChange: () => {}, leadId: 5, leadVersion: 7, defaultInterval: 90, today: "2030-01-02" };

describe("PlanDialog", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); savePlanAction.mockClear(); });

  it("starts flexible, with the settings interval and today as the last wash", async () => {
    render(<PlanDialog {...base} plan={null} />);
    fireEvent.click(await screen.findByRole("button", { name: "Save plan" }));
    await vi.waitFor(() => expect(savePlanAction).toHaveBeenCalledTimes(1));
    expect((savePlanAction.mock.calls[0] as unknown[])[0]).toEqual(
      { leadId: 5, leadVersion: 7, planVersion: undefined, kind: "flexible", intervalDays: 90, price: null, lastServiceDate: "2030-01-02" });
  });

  it("refuses a last wash in the future without calling the server", async () => {
    render(<PlanDialog {...base} plan={plan} />);
    fireEvent.click(await screen.findByRole("button", { name: "Save plan" }));
    expect(await screen.findByText("Last wash can't be in the future")).toBeTruthy();
    expect(savePlanAction).not.toHaveBeenCalled();
  });

  it("refuses an interval outside 7 to 365 days", async () => {
    render(<PlanDialog {...base} plan={{ ...plan, last_service_date: "2030-01-01", interval_days: 5 }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Save plan" }));
    expect(await screen.findByText("Interval is 7 to 365 days")).toBeTruthy();
    expect(savePlanAction).not.toHaveBeenCalled();
  });

  it("shows the server's message when the save is refused", async () => {
    savePlanAction.mockResolvedValueOnce({ ok: false, error: "This changed. Reload to see the latest." });
    render(<PlanDialog {...base} plan={{ ...plan, last_service_date: "2030-01-01" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Save plan" }));
    expect(await screen.findByText("This changed. Reload to see the latest.")).toBeTruthy();
    expect((savePlanAction.mock.calls[0] as unknown[])[0]).toMatchObject({ planVersion: 3, kind: "fixed", intervalDays: 60, price: 2500 });
  });
});
