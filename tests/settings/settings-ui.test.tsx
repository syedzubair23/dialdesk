// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

const updateSettings = vi.fn(async (): Promise<{ ok: boolean; error?: string }> => ({ ok: true }));
const upsertSlot = vi.fn(async (): Promise<{ ok: boolean; error?: string; returnedJobs?: number }> => ({ ok: true }));
vi.mock("@/features/settings/actions", () => ({ updateSettings, upsertSlot }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { SnoozeOptions } = await import("@/features/settings/components/snooze-options");
const { SlotsTable } = await import("@/features/settings/components/slots-table");
const { SlotDialog } = await import("@/features/settings/components/slot-dialog");
const { CalendarHoursForm } = await import("@/features/settings/components/calendar-hours-form");

describe("settings screens", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); updateSettings.mockClear(); upsertSlot.mockClear(); });

  it("refuses a sixth snooze choice", () => {
    render(<SnoozeOptions options={[1, 2, 3, 4, 5]} />);
    fireEvent.change(screen.getByLabelText("Add days"), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByText("Up to 5 choices")).toBeTruthy();
    expect(screen.queryByText("9 days")).toBeNull();
  });

  it("adds a choice in order and saves the list", async () => {
    render(<SnoozeOptions options={[7, 30]} />);
    fireEvent.change(screen.getByLabelText("Add days"), { target: { value: "14" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove 1 week" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ snoozeOptions: [14, 30] }));
  });

  it("refuses a slot that ends at or before its start, with the server's message", async () => {
    render(<SlotDialog open onOpenChange={() => {}} slot={{ id: 1, label: "Morning", start_time: "10:00", end_time: "10:00", sort: 1, active: true }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Save slot" }));
    expect(await screen.findByText("End must be after start")).toBeTruthy();
    expect(upsertSlot).not.toHaveBeenCalled();
  });

  it("shows a server error inline and offers 15-minute times", async () => {
    upsertSlot.mockResolvedValueOnce({ ok: false, error: "A slot with this name exists" });
    render(<SlotDialog open onOpenChange={() => {}} slot={null} />);
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Morning" } });
    fireEvent.click(screen.getByRole("button", { name: "Save slot" }));
    expect(await screen.findByText("A slot with this name exists")).toBeTruthy();
    expect((upsertSlot.mock.calls[0] as unknown[])[0]).toMatchObject({ label: "Morning", start_time: "09:00", end_time: "11:00", active: true });
    openSelect(screen.getByRole("combobox", { name: "Starts" }));
    expect(await screen.findByRole("option", { name: "9:15 am" })).toBeTruthy();
  });

  const morning = { id: 1, label: "Morning", start_time: "09:00", end_time: "11:00", sort: 1, active: true };

  it("asks before switching a slot off in the table, then saves", async () => {
    render(<SlotsTable slots={[morning]} />);
    fireEvent.click(screen.getByRole("switch", { name: "Morning is on" }));
    expect(await screen.findByText("Switch off Morning?")).toBeTruthy();
    expect(upsertSlot).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Switch off" }));
    await vi.waitFor(() => expect(upsertSlot).toHaveBeenCalledWith({ id: 1, label: "Morning", start_time: "09:00", end_time: "11:00", active: false }));
  });

  it("asks before switching a slot off in the dialog", async () => {
    render(<SlotDialog open onOpenChange={() => {}} slot={morning} />);
    fireEvent.click(await screen.findByRole("switch", { name: "On" }));
    fireEvent.click(screen.getByRole("button", { name: "Save slot" }));
    expect(await screen.findByText("Switch off Morning?")).toBeTruthy();
    expect(upsertSlot).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Switch off" }));
    await vi.waitFor(() => expect(upsertSlot).toHaveBeenCalledTimes(1));
    expect((upsertSlot.mock.calls[0] as unknown[])[0]).toMatchObject({ id: 1, active: false });
  });

  it("calendar hours: offers only allowed start times and saves the three keys", async () => {
    render(<CalendarHoursForm dayStart="07:00" dayEnd="19:00" defaultDurationMinutes={90} />);
    openSelect(screen.getByRole("combobox", { name: "Day starts" }));
    expect(await screen.findByRole("option", { name: "12:00" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "12:15" })).toBeNull();
    fireEvent.click(screen.getByRole("option", { name: "08:00" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ dayStart: "08:00", dayEnd: "19:00", defaultDurationMinutes: 90 }));
  });

  it("calendar hours: shows the server's message", async () => {
    updateSettings.mockResolvedValueOnce({ ok: false, error: "Check the settings" });
    render(<CalendarHoursForm dayStart="07:00" dayEnd="19:00" defaultDurationMinutes={90} />);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Check the settings")).toBeTruthy();
  });
});
