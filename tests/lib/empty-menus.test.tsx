// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/features/jobs/actions", () => ({ assign: vi.fn() }));

const { WorkerFilter } = await import("@/features/jobs/calendar/worker-filter");
const { AssignDialog } = await import("@/features/jobs/components/assign-dialog");
const { DeactivateDialog } = await import("@/features/callers/components/deactivate-dialog");

const job = {
  id: 10, lead_id: 5, scheduled_date: "2030-01-02", slot_id: null, start_time: null, duration_minutes: 90, status: "backlog" as const,
  lead_worker_id: null, helper_ids: [], helpers_needed: 0, price: null, cancel_reason: null, cancel_note: null, done_date: null, done_at: null,
  confirmed_at: null, source: "booking", version: 2, lead_name: "Ali", lead_phones: [], lead_address: null, lead_size: 5, lead_region: null,
  lead_owner_id: null,
};
const caller = { id: "c1", name: "Sana", email: "s@x.pk", role: "caller" as const, active: true, leads: 4, invited: false };

describe("menus with nothing to choose say so", () => {
  beforeAll(polyfillSelect);
  afterEach(cleanup);

  it("the calendar worker filter explains there are no workers yet", async () => {
    render(<WorkerFilter workers={[]} selected={null} onChange={() => {}} />);
    fireEvent.pointerDown(screen.getByRole("button", { name: /Workers/ }), { button: 0, pointerType: "mouse" });
    expect(await screen.findByText("No workers yet")).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Add a worker" }).getAttribute("href")).toBe("/admin/workers");
  });

  it("the lead worker list explains there are no active workers", async () => {
    render(<AssignDialog job={job} workers={[]} slots={[]} occupations={[]} times={{ dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 }}
      today="2030-01-01" open onOpenChange={() => {}} />);
    openSelect(screen.getByRole("combobox", { name: "Lead worker" }));
    expect(await screen.findByText("No active workers. Add one under Workers.")).toBeTruthy();
  });

  it("deactivating with nobody to take the leads says why Deactivate is off", async () => {
    render(<DeactivateDialog caller={caller as never} others={[]} defaultTo="" open pending={false} onOpenChange={() => {}} onConfirm={() => {}} />);
    expect(screen.getByRole("button", { name: "Deactivate" }).hasAttribute("disabled")).toBe(true);
    openSelect(screen.getByRole("combobox", { name: "Give their leads to" }));
    expect(await screen.findByText("No other active person can take these leads")).toBeTruthy();
  });
});
