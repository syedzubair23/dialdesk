// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { polyfillSelect } from "./dom";

const STALE = "This changed. Reload to see the latest.";
const markDone = vi.fn<(input: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: false as boolean, error: STALE }));
const refresh = vi.fn();
vi.mock("@/features/jobs/actions", () => ({ markDone }));
vi.mock("@/features/money/actions", () => ({ recordPaymentAction: vi.fn(), setJobPriceAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const { JobDialogs } = await import("@/features/jobs/components/job-dialogs");

const job = (version: number) => ({
  id: 10, lead_id: 5, scheduled_date: "2030-01-02", slot_id: 1, start_time: null, duration_minutes: 90, status: "assigned" as const, lead_worker_id: 1, helper_ids: [],
  helpers_needed: 0, price: null, cancel_reason: null, cancel_note: null, done_date: null, done_at: null,
  confirmed_at: null, source: "booking", version, lead_name: "Ali", lead_phones: [], lead_address: null, lead_size: 5, lead_region: null, lead_owner_id: null,
});
const view = (version: number) => (
  <JobDialogs dialog={{ kind: "done", jobId: 10 }} latest={[job(version)]} onClose={() => {}} workers={[]} slots={[]}
    occupations={[]} times={{ dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 }} cancelReasons={[]} today="2030-01-03" />
);

describe("stale job version", () => {
  beforeAll(polyfillSelect); // the done dialog now holds a Switch, which measures itself
  afterEach(() => { cleanup(); markDone.mockClear(); refresh.mockClear(); });

  it("refreshes on a conflict, then retries with the newer version", async () => {
    const { rerender } = render(view(2));
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    expect(await screen.findByText(STALE)).toBeTruthy();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(markDone.mock.calls[0][0]).toMatchObject({ version: 2 });

    markDone.mockResolvedValueOnce({ ok: true });
    rerender(view(3));
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    await vi.waitFor(() => expect(markDone).toHaveBeenCalledTimes(2));
    expect(markDone.mock.calls[1][0]).toMatchObject({ version: 3 });
  });
});
