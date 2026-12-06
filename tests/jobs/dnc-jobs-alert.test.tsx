// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/features/jobs/actions", () => ({ cancel: vi.fn(async () => ({ ok: true })) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { DncJobsAlert } = await import("@/features/jobs/components/dnc-jobs-alert");

const job = { id: 4, lead_id: 9, version: 1, lead_name: "Ali", scheduled_date: "2030-01-05", status: "assigned" } as never;

describe("DncJobsAlert", () => {
  afterEach(cleanup);

  it("renders nothing without jobs", () => {
    const { container } = render(<DncJobsAlert jobs={[]} cancelReasons={[]} today="2030-01-01" />);
    expect(container.innerHTML).toBe("");
  });

  it("lists the customer, date and status, and opens the cancel dialog with the reason preset and no rebook", () => {
    render(<DncJobsAlert jobs={[job]} cancelReasons={["Weather", "Customer cancelled"]} today="2030-01-01" />);
    expect(screen.getByText("Do-not-call customers with open jobs (1)")).toBeTruthy();
    expect(screen.getByText("Ali")).toBeTruthy();
    expect(screen.getByText("Sat 5 Jan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel job" }));
    expect(screen.getByRole("combobox", { name: "Reason" }).textContent).toContain("Customer cancelled");
    expect(screen.queryByText("Rebook on (optional)")).toBeNull();
  });
});
