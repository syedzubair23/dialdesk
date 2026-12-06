// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { polyfillSelect } from "../jobs/dom";

const recordPaymentAction = vi.fn<(raw: unknown) => Promise<{ ok: boolean }>>(async () => ({ ok: true }));
const compress = vi.fn(async (f: File) => f);
const upload = vi.fn<(path: string, body: unknown, opts: unknown) => Promise<{ pathname: string }>>();
vi.mock("@/features/money/actions", () => ({ recordPaymentAction, setJobPriceAction: vi.fn() }));
vi.mock("browser-image-compression", () => ({ default: compress }));
vi.mock("@vercel/blob/client", () => ({ upload }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { PaymentDialog } = await import("@/features/money/components/payment-dialog");
const { ReceiptsProvider } = await import("@/features/money/receipts/receipts-context");

const defaults = { amount: "500", method: "cash", collectedBy: "3", receivedDate: "2026-11-30" };
const open = (enabled: boolean) => render(
  <ReceiptsProvider enabled={enabled}>
    <PaymentDialog leadId={5} jobId={10} collectors={[{ value: "3", label: "Akram" }]} defaults={defaults} today="2026-11-30" open onOpenChange={() => {}} />
  </ReceiptsProvider>);
const photo = new File(["x"], "receipt.jpg", { type: "image/jpeg" });
const pick = () => fireEvent.change(screen.getByLabelText("Receipt photo (optional)"), { target: { files: [photo] } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save payment" }));

describe("Receipt photo field", () => {
  beforeAll(() => {
    polyfillSelect();
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it("is disabled with a hint when uploads aren't set up, and the payment still saves", async () => {
    open(false);
    expect((screen.getByLabelText("Receipt photo (optional)") as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText("Receipt uploads aren't set up yet")).toBeTruthy();
    save();
    await waitFor(() => expect(recordPaymentAction).toHaveBeenCalledTimes(1));
    expect(upload).not.toHaveBeenCalled();
  });

  it("takes jpeg/png/webp from the gallery or camera (no capture, so screenshots can be picked)", () => {
    open(true);
    const input = screen.getByLabelText("Receipt photo (optional)") as HTMLInputElement;
    expect(input.hasAttribute("capture")).toBe(false);
    expect(input.accept).toBe("image/jpeg,image/png,image/webp");
  });

  it("previews the picked photo and removes it", () => {
    open(true);
    pick();
    expect(screen.getByRole("img", { name: "Receipt photo preview" }).getAttribute("src")).toBe("blob:preview");
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByLabelText("Receipt photo (optional)")).toBeTruthy();
  });

  it("compresses, uploads privately, then saves the payment with the pathname", async () => {
    upload.mockResolvedValueOnce({ pathname: "receipts/abc-XYZ.jpg" });
    open(true);
    pick();
    save();
    await waitFor(() => expect(recordPaymentAction).toHaveBeenCalledTimes(1));
    expect(compress).toHaveBeenCalledWith(photo, expect.objectContaining({ maxSizeMB: 0.2, maxWidthOrHeight: 1600 }));
    expect(upload.mock.calls[0][0]).toMatch(/^receipts\/[0-9a-f-]{36}\.jpg$/);
    expect(upload.mock.calls[0][2]).toMatchObject({ access: "private", handleUploadUrl: "/api/receipts/upload" });
    expect(recordPaymentAction.mock.calls[0][0]).toMatchObject({ amount: 500, receiptPath: "receipts/abc-XYZ.jpg" });
  });

  it("shows the field error and doesn't save when the upload fails", async () => {
    upload.mockRejectedValueOnce(new Error("network"));
    open(true);
    pick();
    save();
    const message = await screen.findByText("Couldn't upload the photo. Try again or save without it.");
    expect(message.closest("[data-slot=form-item]")?.textContent).toContain("Receipt photo");
    expect(recordPaymentAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    save();
    await waitFor(() => expect(recordPaymentAction).toHaveBeenCalledTimes(1));
    expect(recordPaymentAction.mock.calls[0][0]).not.toHaveProperty("receiptPath", expect.any(String));
  });
});
