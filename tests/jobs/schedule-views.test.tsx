// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
const { ScheduleTabs } = await import("@/features/jobs/components/schedule-tabs");
const { ScheduleViews } = await import("@/features/jobs/components/schedule-views");

describe("schedule views", () => {
  afterEach(cleanup);

  it("hides the Week tab below 768px", () => {
    render(<ScheduleTabs view="day" date="2030-01-02" />);
    expect(screen.getByRole("tab", { name: "Week" }).className).toContain("hidden md:inline-flex");
    expect(screen.getByRole("tab", { name: "Day" }).className).not.toContain("hidden");
  });

  it("week view renders the board md-only and the day view phone-only", () => {
    render(<ScheduleViews view="week" day={<p>day</p>} week={<p>board</p>} />);
    expect(screen.getByText("board").parentElement?.className).toBe("hidden md:block");
    expect(screen.getByText("day").parentElement?.className).toBe("md:hidden");
  });

  it("day view renders only the day", () => {
    render(<ScheduleViews view="day" day={<p>day</p>} week={<p>board</p>} />);
    expect(screen.queryByText("board")).toBeNull();
    expect(screen.getByText("day").parentElement?.className).not.toContain("hidden");
  });
});
