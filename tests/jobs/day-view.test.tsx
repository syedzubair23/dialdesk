// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { openSelect, polyfillSelect } from "./dom";

const STALE = "This changed. Reload to see the latest.";
const unassign = vi.fn<(input: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true }));
const refresh = vi.fn();
const toast = { success: vi.fn(), error: vi.fn() };
vi.mock("@/features/jobs/actions", () => ({ unassign }));
vi.mock("@/features/money/actions", () => ({ recordPaymentAction: vi.fn(), setJobPriceAction: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn() }), usePathname: () => "/admin/schedule", useSearchParams: () => new URLSearchParams(),
}));
const { DayView } = await import("@/features/jobs/components/day-view");
const { JobCard } = await import("@/features/jobs/components/job-card");

const base = {
  id: 10, lead_id: 5, scheduled_date: "2030-01-02", slot_id: 1, start_time: null, duration_minutes: 90, status: "assigned" as const, lead_worker_id: 1, helper_ids: [] as number[],
  helpers_needed: 0, price: null, cancel_reason: null, cancel_note: null, done_date: null, done_at: null, confirmed_at: null,
  source: "booking", version: 3, lead_name: "Ali", lead_phones: [], lead_address: null, lead_size: 5, lead_region: null, lead_owner_id: null,
};
const worker = { id: 1, name: "Akram", phone: "0300-1234567", area: null, region: null, active: true, slots: [{ weekday: 3, slotId: 1 }] };
const slots = [{ id: 1, label: "Morning", start_time: "08:00", end_time: "12:00", sort: 1, active: true }];

describe("DayView unassign", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); [unassign, refresh, toast.success, toast.error].forEach((f) => f.mockClear()); });

  const unassignFromMenu = async () => {
    render(<DayView date="2030-01-02" today="2030-01-02" jobs={[base]} backlog={[]} confirming={[]} workers={[worker]} allWorkers={[worker]}
      slots={slots} occupations={[]} times={{ dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 }} cancelReasons={[]} />);
    openSelect(screen.getByRole("button", { name: /more/i }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Unassign" }));
  };

  it("a conflict shows the error and refreshes the board", async () => {
    unassign.mockResolvedValueOnce({ ok: false, error: STALE });
    await unassignFromMenu();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(STALE));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(unassign.mock.calls[0][0]).toEqual({ jobId: 10, version: 3 });
  });

  it("a thrown unassign is reported, not left unhandled", async () => {
    unassign.mockRejectedValueOnce(new Error("Failed to fetch"));
    await unassignFromMenu();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Something went wrong"));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("JobCard details", () => {
  afterEach(cleanup);
  const card = (job: typeof base | Record<string, unknown>, confirming = false) =>
    render(<JobCard job={job as typeof base} workers={[worker]} slots={slots} onAction={() => {}} confirming={confirming} />);

  it("backlog and needs-confirming cards show the date as a short day", () => {
    card({ ...base, status: "backlog", slot_id: null, lead_worker_id: null });
    expect(screen.getByText("Wed 2 Jan")).toBeTruthy();
    cleanup();
    card(base, true);
    expect(screen.getByText("Wed 2 Jan")).toBeTruthy();
    expect(screen.queryByText("2030-01-02")).toBeNull();
  });

  it("names helpers only when there are some", () => {
    card(base);
    expect(screen.queryByText(/helper/)).toBeNull();
    cleanup();
    card({ ...base, helper_ids: [2] });
    expect(screen.getByText("+1 helper")).toBeTruthy();
    cleanup();
    card({ ...base, helper_ids: [2, 3] });
    expect(screen.getByText("+2 helpers")).toBeTruthy();
  });
});

describe("DayView worker cards", () => {
  afterEach(cleanup);
  const view = (jobs: unknown[], list = [worker]) => render(<DayView date="2030-01-02" today="2030-01-02" jobs={jobs as never} backlog={[]} confirming={[]}
    workers={list} allWorkers={list} slots={slots} occupations={[]} times={{ dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 }} cancelReasons={[]} />);

  it("lists a worker's jobs by start time with their span, with no Free rows", () => {
    view([{ ...base, id: 2, start_time: "10:00", lead_name: "Zed" }, { ...base, id: 3, start_time: "08:00", lead_name: "Ali Khan" }]);
    const text = screen.getAllByText(/ · /).map((e) => e.textContent);
    expect(text).toEqual(["08:00–09:30 · Ali Khan", "10:00–11:30 · Zed"]);
    expect(screen.queryByText("Free")).toBeNull();
  });

  it("says No jobs for a working day without jobs, and Off for a day they don't work", () => {
    view([]);
    expect(screen.getByText("No jobs")).toBeTruthy();
    cleanup();
    view([], [{ ...worker, slots: [] }]);
    expect(screen.getByText("Off")).toBeTruthy();
  });
});
