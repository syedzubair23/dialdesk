// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { polyfillSelect } from "../jobs/dom";

const recordPaymentAction = vi.fn<(raw: unknown) => Promise<{ ok: boolean }>>(async () => ({ ok: true }));
vi.mock("@/features/money/actions", () => ({ recordPaymentAction, setJobPriceAction: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { PaymentDialog } = await import("@/features/money/components/payment-dialog");

const defaults = { amount: "500", method: "cash", collectedBy: "3", receivedDate: "2026-11-30" };
const open = () => render(<PaymentDialog leadId={5} jobId={10} collectors={[{ value: "3", label: "Akram" }]} defaults={defaults}
  today="2026-11-30" open onOpenChange={() => {}} />);

describe("PaymentDialog correction", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); recordPaymentAction.mockClear(); });

  it("needs a note, shown under the note field", async () => {
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Correction (take money off)" }));
    fireEvent.click(screen.getByRole("button", { name: "Save payment" }));
    const message = await screen.findByText("Add a note explaining the correction");
    expect(message.closest("[data-slot=form-item]")?.textContent).toContain("Note");
    expect(recordPaymentAction).not.toHaveBeenCalled();
  });

  it("sends the amount negated once", async () => {
    open();
    fireEvent.click(screen.getByRole("switch", { name: "Correction (take money off)" }));
    fireEvent.change(screen.getByLabelText(/Note/), { target: { value: "Refund" } });
    fireEvent.click(screen.getByRole("button", { name: "Save payment" }));
    await waitFor(() => expect(recordPaymentAction).toHaveBeenCalledTimes(1));
    expect(recordPaymentAction.mock.calls[0][0]).toMatchObject({ amount: -500, note: "Refund", jobId: 10 });
  });
});
