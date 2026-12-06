// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { polyfillSelect } from "../dom";

const made: { el: HTMLElement; settings: { itemSelector?: string; eventData?: (el: HTMLElement) => unknown } }[] = [];
const destroy = vi.fn();
vi.mock("@fullcalendar/react/interaction", () => ({
  Draggable: class { constructor(el: HTMLElement, settings: never) { made.push({ el, settings }); } destroy = destroy; },
}));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
const { BacklogPanel, filterBacklog } = await import("@/features/jobs/calendar/backlog-panel");
type Job = import("@/features/jobs/types").Job;

const job = (id: number, name: string, date: string, region: string | null = null, address: string | null = null) =>
  ({ id, lead_id: id, lead_name: name, scheduled_date: date, lead_size: 8, lead_region: region, lead_address: address, duration_minutes: 120 }) as Job;
const jobs = [job(1, "Ali", "2030-02-01", "MEPCO"), job(2, "Sana", "2029-12-20", "LESCO", "Gulgasht"), job(3, "Bashir", "2030-01-05", "MEPCO")];

describe("filterBacklog", () => {
  it("puts overdue (oldest) first and filters by search and DISCO", () => {
    expect(filterBacklog(jobs, "", null).map((j) => j.id)).toEqual([2, 3, 1]);
    expect(filterBacklog(jobs, "gulg", null).map((j) => j.id)).toEqual([2]);
    expect(filterBacklog(jobs, "", "MEPCO").map((j) => j.id)).toEqual([3, 1]);
  });
});

describe("BacklogPanel", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); made.length = 0; destroy.mockClear(); });

  it("lists overdue first with a label, and Assign works without dragging", () => {
    const onAssign = vi.fn();
    render(<BacklogPanel jobs={jobs} today="2030-01-01" hrefOf={(id) => `/s?job=${id}`} onAssign={onAssign} />);
    const items = within(screen.getByRole("list", { name: "Backlog jobs" })).getAllByRole("listitem");
    expect(items.map((li) => li.querySelector("a")?.textContent)).toEqual(["Sana", "Bashir", "Ali"]);
    expect(items[0].textContent).toContain("Overdue · 20 Dec");
    fireEvent.click(screen.getByRole("button", { name: "Assign Bashir" }));
    expect(onAssign).toHaveBeenCalledWith(3);
  });

  it("makes each card draggable with the job's own length", () => {
    render(<BacklogPanel jobs={jobs} today="2030-01-01" hrefOf={() => ""} onAssign={() => {}} />);
    expect(made).toHaveLength(1);
    const card = screen.getByText("Ali").closest("li") as HTMLElement;
    expect(card.matches(made[0].settings.itemSelector ?? "")).toBe(true);
    expect(made[0].settings.eventData?.(card)).toMatchObject({ duration: { minutes: 120 }, create: false });
  });

  it("filters as you type and collapses to a button", () => {
    render(<BacklogPanel jobs={jobs} today="2030-01-01" hrefOf={() => ""} onAssign={() => {}} />);
    fireEvent.change(screen.getByLabelText("Search backlog"), { target: { value: "zzz" } });
    expect(screen.getByText("No backlog jobs match")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hide backlog" }));
    expect(destroy).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Show backlog (3)" })).toBeTruthy();
  });
});
