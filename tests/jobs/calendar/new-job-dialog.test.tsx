// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../dom";

const createAssigned = vi.fn(async () => ({ ok: true, id: 50 }));
const searchLeads = vi.fn(async () => [
  { id: 5, name: "Ali Khan", area: "Gulgasht", region: "MEPCO", size: 10, hasOpenJob: false },
  { id: 6, name: "Ali Raza", area: null, region: null, size: null, hasOpenJob: true },
]);
vi.mock("@/features/jobs/actions", () => ({ createAssigned, searchLeads }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { NewJobDialog, DEFAULT_WORKER_KEY } = await import("@/features/jobs/calendar/new-job-dialog");

// 2030-01-02 is a Wednesday (weekday 3); both work the 08:00-17:00 slot.
const DATE = "2030-01-02";
const slots = [{ id: 1, label: "Day", start_time: "08:00", end_time: "17:00", sort: 1, active: true }];
const worker = (id: number, name: string) => ({
  id, name, phone: "03001234567", id_number: null, area: null, region: null, daily_rate: null, notes: null, active: true, version: 0,
  slots: [{ weekday: 3, slotId: 1 }],
});
const workers = [worker(1, "Akram"), worker(2, "Bilal")];
const times = { dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 };

function setup() {
  render(<NewJobDialog at={{ date: DATE, startTime: "10:00", durationMinutes: 90 }} workers={workers} slots={slots} occupations={[]}
    times={times} today="2030-01-01" open onOpenChange={() => {}} />);
}

async function pickCustomer() {
  fireEvent.click(screen.getByRole("combobox", { name: "Customer" }));
  fireEvent.change(await screen.findByLabelText("Search customers"), { target: { value: "ali" } });
  fireEvent.click(await screen.findByText("Ali Khan", {}, { timeout: 2000 }));
}

describe("NewJobDialog", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });

  it("asks for a customer under the field and books nothing", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Book job" }));
    const message = await screen.findByText("Pick a customer");
    expect(message.closest("[data-slot=form-item]")?.textContent).toContain("Customer");
    expect(createAssigned).not.toHaveBeenCalled();
  });

  it("marks customers that already have an open job and won't pick them", async () => {
    setup();
    fireEvent.click(screen.getByRole("combobox", { name: "Customer" }));
    fireEvent.change(await screen.findByLabelText("Search customers"), { target: { value: "ali" } });
    expect(await screen.findByText("Already has an open job", {}, { timeout: 2000 })).toBeTruthy();
    expect(screen.getByText("Ali Raza").closest("[cmdk-item]")?.getAttribute("aria-disabled")).toBe("true");
  });

  it("books the job with the exact fields and remembers the lead worker when ticked", async () => {
    setup();
    await pickCustomer();
    openSelect(screen.getByRole("combobox", { name: "Lead worker" }));
    fireEvent.click(await screen.findByRole("option", { name: /Akram/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Remember this lead worker/ }));
    fireEvent.click(screen.getByRole("button", { name: "Book job" }));
    await vi.waitFor(() => expect(createAssigned).toHaveBeenCalledTimes(1));
    expect((createAssigned.mock.calls[0] as unknown[])[0]).toEqual({
      leadId: 5, date: DATE, startTime: "10:00", durationMinutes: 90, slotId: null, leadWorkerId: 1, helperIds: [], helpersNeeded: 0,
      allowOffDay: false, price: null,
    });
    expect(localStorage.getItem(DEFAULT_WORKER_KEY)).toBe("1");
  });

  it("starts with the remembered worker", async () => {
    localStorage.setItem(DEFAULT_WORKER_KEY, "2");
    setup();
    expect(screen.getByRole("combobox", { name: "Lead worker" }).textContent).toContain("Bilal");
  });
});
