// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "./dom";

const assign = vi.fn(async () => ({ ok: true }));
vi.mock("@/features/jobs/actions", () => ({ assign }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { AssignDialog } = await import("@/features/jobs/components/assign-dialog");

// 2030-01-02 is a Wednesday (weekday 3).
const DATE = "2030-01-02";
const slots = [{ id: 1, label: "Morning", start_time: "09:00", end_time: "12:00", sort: 1, active: true }];
const worker = (id: number, name: string, works: boolean, region: string | null = null) => ({
  id, name, phone: "03001234567", id_number: null, area: null, region, daily_rate: null, notes: null, active: true, version: 0,
  slots: works ? [{ weekday: 3, slotId: 1 }] : [],
});
const workers = [worker(1, "Akram", true), worker(2, "Bilal", true), worker(3, "Chand", false)];
const job = {
  id: 10, lead_id: 5, scheduled_date: DATE, slot_id: 1, start_time: null, duration_minutes: 90, status: "backlog" as const, lead_worker_id: null, helper_ids: [],
  helpers_needed: 0, price: null, cancel_reason: null, cancel_note: null, done_date: null, done_at: null,
  confirmed_at: null, source: "booking", version: 2, lead_name: "Ali", lead_phones: [], lead_address: null,
  lead_size: 5, lead_region: null as string | null, lead_owner_id: null,
};
const times = { dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 };
// Bilal is on another job 09:00-10:00.
const occupations = [{ workerId: 2, jobId: 99, date: DATE, startTime: "09:00", durationMinutes: 60 }];

function setup(j = job, list = workers) {
  render(<AssignDialog job={j} workers={list} slots={slots} occupations={occupations} times={times} today="2029-12-30" open onOpenChange={() => {}} />);
  openSelect(screen.getByRole("combobox", { name: "Lead worker" }));
}

describe("AssignDialog", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); assign.mockClear(); });

  it("lists same-DISCO workers first under group labels", async () => {
    const list = [worker(1, "Akram", true, "FESCO"), worker(2, "Bilal", true, "LESCO"), worker(3, "Chand", true), worker(4, "Dawood", true, "LESCO")];
    setup({ ...job, lead_region: "LESCO" }, list);
    await screen.findByRole("option", { name: /Bilal/ });
    const text = screen.getByRole("listbox").textContent ?? "";
    expect(text.indexOf("Same DISCO")).toBeLessThan(text.indexOf("Bilal"));
    expect(text.indexOf("Dawood")).toBeLessThan(text.indexOf("Other workers"));
    expect(text.indexOf("Other workers")).toBeLessThan(text.indexOf("Akram"));
    expect(screen.getAllByRole("option")).toHaveLength(4);
  });

  it("shows a single ungrouped list when the job has no DISCO", async () => {
    setup({ ...job, lead_region: null }, [worker(1, "Akram", true, "FESCO"), worker(2, "Bilal", true, "LESCO")]);
    await screen.findByRole("option", { name: /Bilal/ });
    expect(screen.queryByText("Same DISCO")).toBeNull();
  });

  it("disables a worker already on another job", async () => {
    setup();
    const bilal = await screen.findByRole("option", { name: /Bilal/ });
    expect(bilal.getAttribute("aria-disabled")).toBe("true");
    expect(bilal.textContent).toContain("On another job then");
    expect(screen.getByRole("option", { name: /Akram/ }).getAttribute("aria-disabled")).not.toBe("true");
  });

  it("re-evaluates busy workers when the start time changes", async () => {
    setup();
    expect((await screen.findByRole("option", { name: /Bilal/ })).getAttribute("aria-disabled")).toBe("true");
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    openSelect(screen.getByRole("combobox", { name: "Start time" }));
    fireEvent.click(await screen.findByRole("option", { name: "10:00" }));
    openSelect(screen.getByRole("combobox", { name: "Lead worker" }));
    expect((await screen.findByRole("option", { name: /Bilal/ })).getAttribute("aria-disabled")).not.toBe("true");
  });

  it("defaults the duration to the job's 90 minutes", () => {
    render(<AssignDialog job={job} workers={workers} slots={slots} occupations={[]} times={times} today="2029-12-30" open onOpenChange={() => {}} />);
    expect(screen.getByRole("combobox", { name: "Duration" }).textContent).toBe("1 h 30 min");
  });

  it("shows Assign anyway only after an off-day worker is picked", async () => {
    setup();
    fireEvent.click(await screen.findByRole("option", { name: /Akram/ }));
    expect(screen.queryByLabelText("Assign anyway")).toBeNull();
    openSelect(screen.getByRole("combobox", { name: "Lead worker" }));
    fireEvent.click(await screen.findByRole("option", { name: /Chand/ }));
    expect(await screen.findByLabelText("Assign anyway")).toBeTruthy();
  });

  it("asks for a lead worker under the field and does not assign", async () => {
    render(<AssignDialog job={job} workers={workers} slots={slots} occupations={occupations} times={times} today="2029-12-30" open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    const message = await screen.findByText("Choose a lead worker");
    expect(message.closest("[data-slot=form-item]")?.textContent).toContain("Lead worker");
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByRole("combobox", { name: "Lead worker" }).getAttribute("aria-invalid")).toBe("true");
  });

  it("sends no time window when None is chosen", async () => {
    setup();
    fireEvent.click(await screen.findByRole("option", { name: /Akram/ }));
    openSelect(screen.getByRole("combobox", { name: "Time window" }));
    fireEvent.click(await screen.findByRole("option", { name: "None" }));
    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    await vi.waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect((assign.mock.calls[0] as unknown[])[0]).toMatchObject({ slotId: null, startTime: "09:00" });
  });

  it("lets you tick at most five helpers", async () => {
    const crew = [1, 2, 3, 4, 5, 6, 7].map((n) => worker(n, `Worker${n}`, true));
    render(<AssignDialog job={job} workers={crew} slots={slots} occupations={[]} times={times} today="2029-12-30" open onOpenChange={() => {}} />);
    openSelect(screen.getByRole("combobox", { name: "Lead worker" }));
    fireEvent.click(await screen.findByRole("option", { name: /Worker1/ }));
    for (const n of [2, 3, 4, 5, 6]) fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(`Worker${n}`) }));
    expect(screen.getByRole("checkbox", { name: /Worker7/ }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/Up to 5 helpers/)).toBeTruthy();
  });

  it("sends the chosen worker to assign", async () => {
    setup();
    fireEvent.click(await screen.findByRole("option", { name: /Akram/ }));
    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    await vi.waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect((assign.mock.calls[0] as unknown[])[0]).toMatchObject({ jobId: 10, version: 2, date: DATE, startTime: "09:00", durationMinutes: 90, slotId: 1, leadWorkerId: 1, helperIds: [] });
  });
});
