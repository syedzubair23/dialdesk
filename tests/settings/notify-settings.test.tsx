// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { polyfillSelect } from "../jobs/dom";

const updateSettings = vi.fn(async (...a: unknown[]) => (void a, { ok: true as const }));
const runSweepNow = vi.fn(async () => ({ ok: true as const, counts: { unassigned_soon: 1, overdue: 2, dnc_open_job: 0 } }));
vi.mock("@/features/settings/actions", () => ({ updateSettings, runSweepNow }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
const { NotifySettings } = await import("@/features/settings/components/notify-settings");
const { toast } = await import("sonner");
polyfillSelect();

const kinds = { unassigned_soon: true, overdue: true, dnc_open_job: true };

describe("NotifySettings", () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it("saves switched-off kinds; Save stays off until something changes", async () => {
    render(<NotifySettings kinds={kinds} hour={7} lastRun={null} timeZone="Asia/Karachi" />);
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(screen.getByText("Hasn't run yet.")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Overdue jobs" }));
    fireEvent.click(save);
    await vi.waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ notifyKinds: { ...kinds, overdue: false }, notifyHour: 7 }));
  });

  it("shows the last run and runs now on request", async () => {
    render(<NotifySettings kinds={kinds} hour={7} lastRun={{ at: "2026-12-01T03:00:00.000Z", counts: { overdue: 2 } }} timeZone="Asia/Karachi" />);
    expect(screen.getByText("Last ran 1 Dec, 08:00: 2 notifications.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Run now" }));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Checked: 3 things need attention"));
  });
});
