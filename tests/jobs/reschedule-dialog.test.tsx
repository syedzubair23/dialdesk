// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { polyfillSelect } from "./dom";

const reschedule = vi.fn<(input: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true }));
vi.mock("@/features/jobs/actions", () => ({ reschedule }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { RescheduleDialog } = await import("@/features/jobs/components/reschedule-dialog");

const times = { dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 };
const slots = [{ id: 1, label: "Morning" }];
const job = { id: 10, version: 2, lead_name: "Ali", scheduled_date: "2030-01-02", slot_id: 1, status: "assigned" as const,
  start_time: "09:30" as string | null, duration_minutes: 60 };
const open = (j = job) => render(<RescheduleDialog job={j} slots={slots} times={times} today="2029-12-30" open onOpenChange={() => {}} />);
const save = () => fireEvent.click(screen.getByRole("button", { name: "Reschedule" }));

describe("RescheduleDialog", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); reschedule.mockClear(); });

  it("prefills the job's time and duration and sends them", async () => {
    open();
    expect(screen.getByRole("combobox", { name: "Start time" }).textContent).toBe("09:30");
    expect(screen.getByRole("combobox", { name: "Duration" }).textContent).toBe("1 h");
    save();
    await vi.waitFor(() => expect(reschedule).toHaveBeenCalledTimes(1));
    expect(reschedule.mock.calls[0][0]).toEqual({ jobId: 10, version: 2, date: "2030-01-02", slotId: 1, startTime: "09:30", durationMinutes: 60 });
  });

  it("falls back to the default duration for a job without a time", async () => {
    open({ ...job, status: "backlog" as never, start_time: null, duration_minutes: 0 });
    expect(screen.getByRole("combobox", { name: "Duration" }).textContent).toBe("1 h 30 min");
    save();
    await vi.waitFor(() => expect(reschedule).toHaveBeenCalledTimes(1));
    expect(reschedule.mock.calls[0][0]).toMatchObject({ startTime: undefined, durationMinutes: 90 });
  });

  it("shows the server's refusal inline when an assigned job has no time", async () => {
    reschedule.mockResolvedValueOnce({ ok: false, error: "Pick a start time" });
    open({ ...job, start_time: null });
    save();
    expect(await screen.findByText("Pick a start time")).toBeTruthy();
  });
});
