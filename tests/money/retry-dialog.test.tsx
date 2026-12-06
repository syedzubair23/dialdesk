// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

const markDone = vi.fn<(raw: unknown) => Promise<{ ok: boolean }>>(async () => ({ ok: true }));
const recordPaymentAction = vi.fn<(raw: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: false, error: "Nope" }));
vi.mock("@/features/jobs/actions", () => ({ markDone }));
vi.mock("@/features/money/actions", () => ({ recordPaymentAction, setJobPriceAction: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { JobDialogs } = await import("@/features/jobs/components/job-dialogs");

const job = { id: 10, lead_id: 5, scheduled_date: "2026-11-29", slot_id: 1, start_time: null, duration_minutes: 90, status: "assigned" as const, lead_worker_id: 3, helper_ids: [],
  helpers_needed: 0, price: 2500, cancel_reason: null, cancel_note: null, done_date: null, done_at: null, confirmed_at: null,
  source: "booking", version: 2, lead_name: "Ali", lead_phones: [], lead_address: null, lead_size: 5, lead_region: null, lead_owner_id: null };
const view = (latest: typeof job[]) => (
  <JobDialogs dialog={{ kind: "done", jobId: 10 }} latest={latest} onClose={vi.fn()} workers={[{ id: 3, name: "Akram" }] as never}
    slots={[]} occupations={[]} times={{ dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 }} cancelReasons={[]} today="2026-11-30" />
);

describe("payment retry after done", () => {
  beforeAll(polyfillSelect);
  afterEach(cleanup);

  it("stays open and prefilled when the done job leaves the list", async () => {
    const { rerender } = render(view([job]));
    fireEvent.click(screen.getByRole("switch", { name: "Payment received" }));
    openSelect(screen.getByRole("combobox", { name: "Method" }));
    fireEvent.click(await screen.findByRole("option", { name: "Cash" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    expect(await screen.findByText("Record payment")).toBeTruthy();
    rerender(view([]));
    await waitFor(() => expect(screen.getByText("Record payment")).toBeTruthy());
    expect((screen.getByLabelText("Amount") as HTMLInputElement).value).toBe("2500");
  });
});
