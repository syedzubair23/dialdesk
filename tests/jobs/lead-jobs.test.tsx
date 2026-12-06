// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/features/jobs/actions", () => ({ addJob: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { LeadJobs } = await import("@/features/jobs/components/lead-jobs");

const job = { id: 7, scheduled_date: "2030-01-02", slot_id: 1, status: "assigned", lead_worker_id: 3 } as never;
const times = { dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 };
const props = { leadId: 1, jobs: [job], times, slots: [{ id: 1, label: "Morning" }], workers: [{ id: 3, name: "Akram" }], today: "2029-12-30" };

describe("LeadJobs", () => {
  afterEach(cleanup);

  it("shows callers the rows only", () => {
    render(<LeadJobs {...props} isAdmin={false} />);
    expect(screen.getByText("Akram")).toBeTruthy();
    expect(screen.getByText("Morning")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add job" })).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("gives admins the Add job button and row links", () => {
    render(<LeadJobs {...props} isAdmin />);
    expect(screen.getByRole("button", { name: "Add job" })).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/admin/schedule?date=2030-01-02&job=7");
  });

  it("shows the empty state to admins and nothing to callers", () => {
    render(<LeadJobs {...props} jobs={[]} isAdmin />);
    expect(screen.getByText("No wash jobs yet.")).toBeTruthy();
    cleanup();
    const { container } = render(<LeadJobs {...props} jobs={[]} isAdmin={false} />);
    expect(container.innerHTML).toBe("");
  });
});
