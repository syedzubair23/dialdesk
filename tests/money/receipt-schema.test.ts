import { describe, expect, it } from "vitest";
import { paymentSchema } from "@/features/money/schema";

const base = { leadId: 1, jobId: 2, amount: 500, method: "cash", receivedDate: "2026-11-30" };
const ok = (receiptPath: unknown) => paymentSchema.safeParse({ ...base, receiptPath }).success;

describe("paymentSchema receiptPath", () => {
  it("is optional", () => {
    expect(paymentSchema.safeParse(base).success).toBe(true);
    expect(ok(null)).toBe(true);
  });

  it("accepts the shape uploads create: receipts/<uuid>[-<Blob suffix>].<ext>", () => {
    expect(ok("receipts/0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f-NoOVGDVcqSPc7VYCUAGnTzLTG2qEM2.jpg")).toBe(true);
    expect(ok("receipts/0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f.webp")).toBe(true);
    expect(ok("receipts/0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f-Ab_c-9.png")).toBe(true);
  });

  it("refuses anything outside receipts/, URLs, traversal and long paths", () => {
    const uuid = "0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f";
    for (const bad of ["other/x.jpg", `https://x.private.blob.vercel-storage.com/receipts/${uuid}.jpg`, "receipts/../secret.jpg",
      "receipts/..", "receipts/.", "receipts/", "receipts/a.jpg", `receipts/${uuid}.pdf`, `receipts/${uuid}.svg`, `receipts/${uuid}-a b.jpg`,
      `receipts/${uuid}-a.b.jpg`, `receipts/${uuid}-../x.jpg`, `receipts/${uuid}-a/b.jpg`, `receipts/${uuid}-${"a".repeat(65)}.jpg`,
      `receipts/../${uuid}.jpg`, `receipts/${uuid}-${"a".repeat(300)}.jpg`, 42]) {
      expect(ok(bad), String(bad)).toBe(false);
    }
  });
});
