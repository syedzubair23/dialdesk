// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { polyfillSelect } from "../dom";

const replace = vi.fn();
const push = vi.fn();
let search = "view=week&date=2026-11-30";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, refresh: vi.fn() }),
  usePathname: () => "/admin/schedule",
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

const { WeekCalendar } = await import("@/features/jobs/calendar/week-calendar");
const { CalendarToolbar } = await import("@/features/jobs/calendar/calendar-toolbar");

const workers = [{ id: 1, name: "Akram Khan" }, { id: 2, name: "Bilal" }];

describe("WeekCalendar", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); vi.clearAllMocks(); search = "view=week&date=2026-11-30"; });

  it("mounts the week grid with job chips and day-header counts", async () => {
    const onOpen = vi.fn();
    render(
      <TooltipProvider>
        <WeekCalendar start="2026-11-30" dayStart="07:00" dayEnd="19:00" nowIso="2026-12-01T14:05:00" onOpen={onOpen}
          events={[{ id: "job:7", start: "2026-12-01T10:00:00", end: "2026-12-01T11:30:00", title: "AK · Ali Khan · 10 kW · Assigned", className: "job-assigned", extendedProps: { jobId: 7 } }]}
          counts={{ "2026-12-01": { working: 1, total: 2, off: ["Bilal"] } }} />
      </TooltipProvider>,
    );
    const region = screen.getByRole("region", { name: "Week calendar" });
    expect(region.className).toContain("fc-scope");
    await waitFor(() => expect(screen.getByText("AK · Ali Khan · 10 kW · Assigned")).toBeTruthy());
    expect(screen.getByText("Tue 1 Dec")).toBeTruthy();
    expect(screen.getByText("1 of 2 working")).toBeTruthy();
    fireEvent.click(screen.getByText("AK · Ali Khan · 10 kW · Assigned"));
    expect(onOpen).toHaveBeenCalledWith(7);
  });
});

describe("CalendarToolbar", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); vi.clearAllMocks(); search = "view=week&date=2026-11-30"; });

  const toolbar = () => render(<CalendarToolbar start="2026-11-30" today="2026-12-01" workers={workers} />);

  it("shows the week title, steps by a week and goes back to today", () => {
    toolbar();
    expect(screen.getByText("30 Nov – 6 Dec 2026")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Previous week" }).getAttribute("href")).toBe("/admin/schedule?view=week&date=2026-11-23");
    expect(screen.getByRole("link", { name: "Next week" }).getAttribute("href")).toBe("/admin/schedule?view=week&date=2026-12-07");
    expect(screen.getByRole("link", { name: "Today" }).getAttribute("href")).toBe("/admin/schedule?view=week&date=2026-12-01");
    expect(screen.getByRole("button", { name: "New job" })).toBeTruthy();
  });

  it("ticking a worker puts ?workers= in the URL", async () => {
    toolbar();
    fireEvent.pointerDown(screen.getByRole("button", { name: /^Workers:/ }), { button: 0, ctrlKey: false, pointerType: "mouse" });
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Bilal" }));
    expect(replace).toHaveBeenCalledWith("/admin/schedule?view=week&date=2026-11-30&workers=2", { scroll: false });
  });

  it("unticking the last worker clears the filter", async () => {
    search = "view=week&date=2026-11-30&workers=2";
    toolbar();
    expect(screen.getByRole("button", { name: /^Workers:/ }).textContent).toContain("Bilal");
    fireEvent.pointerDown(screen.getByRole("button", { name: /^Workers:/ }), { button: 0, ctrlKey: false, pointerType: "mouse" });
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Bilal" }));
    expect(replace).toHaveBeenCalledWith("/admin/schedule?view=week&date=2026-11-30", { scroll: false });
  });
});
