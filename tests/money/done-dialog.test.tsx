// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

const markDone = vi.fn<(raw: unknown) => Promise<{ ok: boolean }>>(async () => ({ ok: true }));
const recordPaymentAction = vi.fn<(raw: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true }));
const toast = { success: vi.fn(), warning: vi.fn(), error: vi.fn() };
vi.mock("@/features/jobs/actions", () => ({ markDone }));
vi.mock("@/features/money/actions", () => ({ recordPaymentAction, setJobPriceAction: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { DoneDialog } = await import("@/features/jobs/components/done-dialog");

const workers = [{ id: 3, name: "Akram" }, { id: 4, name: "Bilal" }] as never;
const job = { id: 10, version: 2, lead_id: 5, lead_name: "Ali", scheduled_date: "2026-11-29", price: 2500, lead_worker_id: 3, helper_ids: [4] };
const open = () => render(<DoneDialog job={job} workers={workers} today="2026-11-30" open onOpenChange={() => {}} />);

describe("DoneDialog with a payment", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); [markDone, recordPaymentAction, ...Object.values(toast)].forEach((f) => f.mockClear()); });

  it("marks done only when no payment is switched on", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    await waitFor(() => expect(markDone).toHaveBeenCalledTimes(1));
    expect(recordPaymentAction).not.toHaveBeenCalled();
  });

  it("marks done, then records the payment with the lead worker as collector", async () => {
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Payment received" }));
    expect((screen.getByLabelText("Amount") as HTMLInputElement).value).toBe("2500");
    openSelect(screen.getByRole("combobox", { name: "Method" }));
    fireEvent.click(await screen.findByRole("option", { name: "JazzCash" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    await waitFor(() => expect(recordPaymentAction).toHaveBeenCalledTimes(1));
    expect(markDone.mock.invocationCallOrder[0]).toBeLessThan(recordPaymentAction.mock.invocationCallOrder[0]);
    expect(recordPaymentAction.mock.calls[0][0]).toEqual({ leadId: 5, jobId: 10, amount: 2500, method: "jazzcash",
      collectedByWorkerId: 3, receivedDate: "2026-11-29" });
  });

  it("offers the helpers and the office as collectors", async () => {
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Payment received" }));
    openSelect(screen.getByRole("combobox", { name: "Collected by" }));
    expect(await screen.findByRole("option", { name: "Bilal" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Office" })).toBeTruthy();
  });

  it("when the payment fails after done, says so and reopens the payment dialog prefilled", async () => {
    recordPaymentAction.mockResolvedValueOnce({ ok: false, error: "That worker wasn't on this job" });
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Payment received" }));
    openSelect(screen.getByRole("combobox", { name: "Method" }));
    fireEvent.click(await screen.findByRole("option", { name: "Cash" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Marked done. Payment wasn't saved: That worker wasn't on this job"));
    expect(await screen.findByText("Record payment")).toBeTruthy();
    expect((screen.getByLabelText("Amount") as HTMLInputElement).value).toBe("2500");
  });

  it("treats a thrown payment as a failure and never sends done twice", async () => {
    recordPaymentAction.mockRejectedValueOnce(new Error("boom"));
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Payment received" }));
    openSelect(screen.getByRole("combobox", { name: "Method" }));
    fireEvent.click(await screen.findByRole("option", { name: "Cash" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Marked done. Payment wasn't saved: Something went wrong"));
    expect(await screen.findByText("Record payment")).toBeTruthy();
    expect(markDone).toHaveBeenCalledTimes(1);
  });

  it("records no payment when marking done fails", async () => {
    markDone.mockResolvedValueOnce({ ok: false, error: "This changed. Reload to see the latest." } as never);
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Payment received" }));
    openSelect(screen.getByRole("combobox", { name: "Method" }));
    fireEvent.click(await screen.findByRole("option", { name: "Cash" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    expect(await screen.findByText("This changed. Reload to see the latest.")).toBeTruthy();
    expect(recordPaymentAction).not.toHaveBeenCalled();
  });

  it("a thrown markDone shows an inline error and records no payment", async () => {
    markDone.mockRejectedValueOnce(new Error("Forbidden"));
    open();
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    expect(await screen.findByText("Something went wrong")).toBeTruthy();
    expect(recordPaymentAction).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Mark done" }) as HTMLButtonElement).disabled).toBe(false);
  });
});
