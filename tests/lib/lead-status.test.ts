import { describe, expect, it } from "vitest";
import { LEAD_STATUSES, statusStyle } from "@/lib/lead-status";

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("lead status pills", () => {
  const all = [...LEAD_STATUSES, "dnc"] as const;

  it("every status pair has at least 4.5:1 contrast", () => {
    for (const s of all) {
      const { bg, fg } = statusStyle(s);
      expect(contrast(bg, fg), s).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("labels are sentence case", () => {
    for (const s of all) {
      const { label } = statusStyle(s);
      expect(label[0]).toBe(label[0].toUpperCase());
      expect(label.slice(1)).toBe(label.slice(1).toLowerCase());
    }
  });

  it("uses the ui-context pairs", () => {
    expect(statusStyle("dnc")).toEqual({ label: "Do not call", bg: "#FBE3E3", fg: "#AF051E" });
    expect(statusStyle("booked").label).toBe("Booked");
  });
});
