// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

const markDone = vi.fn<(raw: unknown) => Promise<{ ok: boolean }>>(async () => ({ ok: true }));
const recordPaymentAction = vi.fn<(raw: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true }));
const upload = vi.fn(async () => ({ pathname: "receipts/0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f-Xy12.jpg" }));
vi.mock("@/features/jobs/actions", () => ({ markDone }));
vi.mock("@/features/money/actions", () => ({ recordPaymentAction, setJobPriceAction: vi.fn() }));
vi.mock("browser-image-compression", () => ({ default: async (f: File) => f }));
vi.mock("@vercel/blob/client", () => ({ upload }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { DoneDialog } = await import("@/features/jobs/components/done-dialog");
const { ReceiptsProvider } = await import("@/features/money/receipts/receipts-context");

const job = { id: 10, version: 2, lead_id: 5, lead_name: "Ali", scheduled_date: "2026-11-29", price: 2500, lead_worker_id: 3, helper_ids: [] };

describe("Done dialog receipt", () => {
  beforeAll(() => {
    polyfillSelect();
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it("reuses the uploaded photo in the payment retry instead of uploading it again", async () => {
    recordPaymentAction.mockResolvedValueOnce({ ok: false, error: "Nope" });
    render(<ReceiptsProvider enabled><DoneDialog job={job} workers={[{ id: 3, name: "Akram" }] as never} today="2026-11-30" open onOpenChange={() => {}} /></ReceiptsProvider>);
    fireEvent.click(screen.getByRole("switch", { name: "Payment received" }));
    openSelect(screen.getByRole("combobox", { name: "Method" }));
    fireEvent.click(await screen.findByRole("option", { name: "Cash" }));
    fireEvent.change(screen.getByLabelText("Receipt photo (optional)"), { target: { files: [new File(["x"], "r.jpg", { type: "image/jpeg" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save payment" }));
    await waitFor(() => expect(recordPaymentAction).toHaveBeenCalledTimes(2));
    expect(upload).toHaveBeenCalledTimes(1);
    const [first, second] = recordPaymentAction.mock.calls.map((c) => (c[0] as { receiptPath?: string }).receiptPath);
    expect(second).toBe(first);
    expect(first).toMatch(/^receipts\//);
    expect(markDone).toHaveBeenCalledTimes(1);
  });
});
