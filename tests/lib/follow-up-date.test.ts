import { describe, expect, it } from "vitest";
import { checkFollowUp } from "@/lib/dates";

const NOW = new Date("2026-11-29T10:00:00Z"); // 15:00 Karachi

describe("checkFollowUp", () => {
  it("accepts a future Karachi time", () => {
    expect(checkFollowUp("2026-12-01T11:00", NOW)).toEqual({ ok: true, iso: "2026-12-01T06:00:00.000Z" });
  });
  it("rejects impossible dates", () => {
    expect(checkFollowUp("2026-02-30T11:00", NOW)).toEqual({ ok: false, error: "That date does not exist" });
    expect(checkFollowUp("2026-12-01T25:00", NOW)).toEqual({ ok: false, error: "That date does not exist" });
  });
  it("rejects times already past", () => {
    expect(checkFollowUp("2026-11-29T14:00", NOW)).toEqual({ ok: false, error: "Pick a time in the future" });
  });
  it("allows a few minutes of slack for slow submits", () => {
    expect(checkFollowUp("2026-11-29T14:58", NOW).ok).toBe(true);
  });
});
