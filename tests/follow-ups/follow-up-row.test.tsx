// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Lead } from "@/lib/lead";
import type { FollowUpItem } from "@/features/follow-ups/types";

const snoozePlanAction = vi.fn(async (): Promise<{ ok: boolean; error?: string }> => ({ ok: true }));
vi.mock("@/features/plans/actions", () => ({ snoozePlanAction, savePlanAction: vi.fn(), stopPlanAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { FollowUpRow } = await import("@/features/follow-ups/components/follow-up-row");

const lead = { id: 9, name: "Ayesha", phones: ["03001234567"], status: "recurring", region: "LESCO", size: 5 } as unknown as Lead;
const now = new Date("2030-01-02T06:00:00Z");
const item = (over: Partial<FollowUpItem>): FollowUpItem => ({ lead, reason: "service_due", due: "2030-01-02", jobId: null, planVersion: 4, ...over });
const view = (i: FollowUpItem) => render(<TooltipProvider><ul><FollowUpRow item={i} now={now} snoozeOptions={[7, 30, 14]} /></ul></TooltipProvider>);

describe("FollowUpRow", () => {
  afterEach(() => { cleanup(); snoozePlanAction.mockClear(); });

  it("shows the Wash due badge and a Snooze menu for a wash reminder", () => {
    view(item({}));
    expect(screen.getByText("Wash due")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Snooze/ })).toBeTruthy();
  });

  it("has no Snooze for a call back", () => {
    view(item({ reason: "call_back", due: "2030-01-02T04:00:00.000Z", planVersion: null }));
    expect(screen.getByText("Call back")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Snooze/ })).toBeNull();
  });

  it("lists the settings choices and snoozes 1 week to a week from today", async () => {
    view(item({}));
    fireEvent.keyDown(screen.getByRole("button", { name: /Snooze/ }), { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: "1 month" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "14 days" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Pick date…" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "1 week" }));
    await vi.waitFor(() => expect(snoozePlanAction).toHaveBeenCalledTimes(1));
    expect((snoozePlanAction.mock.calls[0] as unknown[])[0]).toEqual({ leadId: 9, planVersion: 4, until: "2030-01-09" });
  });
});
