// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const recordHandoverAction = vi.fn<(raw: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true }));
vi.mock("@/features/money/actions", () => ({ recordHandoverAction, recordPaymentAction: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { HandoverDialog } = await import("@/features/money/components/handover-dialog");
const { HoldingsTable } = await import("@/features/money/components/holdings-table");
const { BalancesTable } = await import("@/features/money/components/balances-table");
const { RecentPayments } = await import("@/features/money/components/recent-payments");

const open = () => render(<HandoverDialog workerId={3} workerName="Akram" today="2026-11-30" open onOpenChange={() => {}} />);
const typeAmount = (v: string) => fireEvent.change(screen.getByLabelText("Amount"), { target: { value: v } });

describe("HandoverDialog", () => {
  afterEach(() => { cleanup(); recordHandoverAction.mockReset(); recordHandoverAction.mockResolvedValue({ ok: true }); });

  it("shows the server's over-holding message under the note", async () => {
    recordHandoverAction.mockResolvedValue({ ok: false, error: "Akram only holds Rs 500. Add a note to record more." });
    open();
    typeAmount("900");
    fireEvent.click(screen.getByRole("button", { name: "Save hand-over" }));
    expect(await screen.findByText("Akram only holds Rs 500. Add a note to record more.")).toBeTruthy();
  });

  it("calls the action with the worker, amount and today's date", async () => {
    open();
    typeAmount("500");
    fireEvent.click(screen.getByRole("button", { name: "Save hand-over" }));
    await waitFor(() => expect(recordHandoverAction).toHaveBeenCalledTimes(1));
    expect(recordHandoverAction.mock.calls[0][0]).toEqual({ workerId: 3, amount: 500, receivedDate: "2026-11-30", note: undefined });
  });

  it("retries with a note after the over-holding message, and clears the message", async () => {
    recordHandoverAction.mockResolvedValueOnce({ ok: false, error: "Akram only holds Rs 500. Add a note to record more." });
    open();
    typeAmount("900");
    fireEvent.click(screen.getByRole("button", { name: "Save hand-over" }));
    expect(await screen.findByText(/only holds Rs 500/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Rest was a tip" } });
    fireEvent.click(screen.getByRole("button", { name: "Save hand-over" }));
    await waitFor(() => expect(recordHandoverAction).toHaveBeenCalledTimes(2));
    expect(recordHandoverAction.mock.calls[1][0]).toMatchObject({ amount: 900, note: "Rest was a tip" });
    await waitFor(() => expect(screen.queryByText(/only holds Rs 500/)).toBeNull());
  });

  it("does not call the action without an amount", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Save hand-over" }));
    expect(await screen.findByText("Enter an amount")).toBeTruthy();
    expect(recordHandoverAction).not.toHaveBeenCalled();
  });
});

describe("money tables", () => {
  afterEach(cleanup);
  it("explain themselves when empty", () => {
    render(<><HoldingsTable rows={[]} today="2026-11-30" /><BalancesTable rows={[]} /><RecentPayments payments={[]} /></>);
    expect(screen.getByText("No workers yet")).toBeTruthy();
    expect(screen.getByText("Nobody owes anything")).toBeTruthy();
    expect(screen.getByText("No payments yet")).toBeTruthy();
  });
  it("list a holding with its hand-over button, and an owing customer as a link", () => {
    render(<><HoldingsTable rows={[{ workerId: 3, name: "Akram", collected: 4500, handedOver: 1500, holding: 3000 }]} today="2026-11-30" />
      <BalancesTable rows={[{ leadId: 9, name: "Ali", charged: 3000, paid: 1000, balance: 2000 }]} /></>);
    expect(screen.getByRole("button", { name: "Record hand-over" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ali" }).getAttribute("href")).toBe("/leads/9");
    expect(screen.getByText("Owes")).toBeTruthy();
  });
});
