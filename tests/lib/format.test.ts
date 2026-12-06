import { describe, expect, it } from "vitest";
import { dueLabel, formatSize, formatMoney, monthYear } from "@/lib/format";

const NOW = new Date("2026-11-29T10:00:00Z"); // 15:00 Karachi

describe("format", () => {
  it("due today shows the Karachi time", () => {
    expect(dueLabel("2026-11-29T06:00:00.000Z", NOW)).toEqual({ text: "Today 11:00", overdue: false });
  });
  it("earlier days are overdue", () => {
    expect(dueLabel("2026-11-27T06:00:00.000Z", NOW)).toEqual({ text: "Overdue since 27 Nov", overdue: true });
  });
  it("future days show the date", () => {
    expect(dueLabel("2026-12-03T06:00:00.000Z", NOW)).toEqual({ text: "3 Dec 11:00", overdue: false });
  });
  it("formats rupees with separators and a leading minus", () => {
    expect(formatMoney(0)).toBe("Rs 0");
    expect(formatMoney(-500)).toBe("-Rs 500");
    expect(formatMoney(10_000_000)).toBe("Rs 10,000,000");
  });
  it("kW and month helpers", () => {
    expect(formatSize(12.5)).toBe("12.5 kW");
    expect(formatSize(null)).toBeNull();
    expect(monthYear("2024-03-02")).toBe("Mar 2024");
  });
});
