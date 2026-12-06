// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DatePicker } from "@/components/date-picker";
import { pickerDate } from "@/lib/date-labels";

class RO { observe() {} unobserve() {} disconnect() {} }
vi.stubGlobal("ResizeObserver", RO);

describe("pickerDate", () => {
  it("writes weekday, day, month and year", () => {
    expect(pickerDate("2026-12-02")).toBe("Wed 2 Dec 2026");
    expect(pickerDate("2026-02-30")).toBe("");
  });
});

describe("DatePicker", () => {
  afterEach(cleanup);

  it("shows the value in words, disables days before min and returns YYYY-MM-DD", () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Day" value="2026-12-10" min="2026-12-05" onChange={onChange} />);
    const trigger = screen.getByRole("button", { name: "Day" });
    expect(trigger.textContent).toContain("Thu 10 Dec 2026");
    fireEvent.click(trigger);
    const cell = (day: string) => screen.getAllByRole("gridcell").find((c) => c.textContent === day)!.querySelector("button")!;
    expect(cell("3").disabled).toBe(true);
    fireEvent.click(cell("15"));
    expect(onChange).toHaveBeenCalledWith("2026-12-15");
  });
});
