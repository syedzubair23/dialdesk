// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "./dom";

const cancel = vi.fn(async () => ({ ok: true }));
vi.mock("@/features/jobs/actions", () => ({ cancel }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { CancelDialog } = await import("@/features/jobs/components/cancel-dialog");

const job = { id: 10, version: 2, scheduled_date: "2030-01-02", lead_name: "Ali" };
const reasons = ["Weather", "Other"];

async function pick(reason: string) {
  openSelect(screen.getByRole("combobox", { name: "Reason" }));
  fireEvent.click(await screen.findByRole("option", { name: reason }));
}

describe("CancelDialog", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); cancel.mockClear(); });

  it("won't submit Other without a note", async () => {
    render(<CancelDialog job={job} reasons={reasons} today="2029-12-30" open onOpenChange={() => {}} />);
    await pick("Other");
    fireEvent.click(screen.getByRole("button", { name: "Cancel job" }));
    expect(await screen.findByText("Add a note for Other")).toBeTruthy();
    expect(cancel).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Note").getAttribute("aria-invalid")).toBe("true");
  });

  it("marks the Reason trigger invalid and shows the message under it", async () => {
    render(<CancelDialog job={job} reasons={reasons} today="2029-12-30" open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel job" }));
    const message = await screen.findByText("Pick a reason");
    expect(message.closest("[data-slot=form-item]")?.textContent).toContain("Reason");
    expect(screen.getByRole("combobox", { name: "Reason" }).getAttribute("aria-invalid")).toBe("true");
    expect(cancel).not.toHaveBeenCalled();
  });

  it("submits a normal reason without a note", async () => {
    render(<CancelDialog job={job} reasons={reasons} today="2029-12-30" open onOpenChange={() => {}} />);
    await pick("Weather");
    fireEvent.click(screen.getByRole("button", { name: "Cancel job" }));
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledTimes(1));
    expect((cancel.mock.calls[0] as unknown[])[0]).toMatchObject({ jobId: 10, version: 2, reason: "Weather" });
  });
});
