// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

const logOutcome = vi.fn(async () => ({ ok: true }));
vi.mock("@/features/calls/actions", () => ({ logOutcome }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { OutcomeForm } = await import("@/features/calls/components/outcome-form");

describe("OutcomeForm confirmations", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); logOutcome.mockClear(); });

  it.each([["Do not call", "Mark as do not call?"], ["Wrong number", "Mark this number as wrong?"], ["Not interested", "Mark as not interested?"]])(
    "%s asks for confirmation before saving", async (button, title) => {
      render(<OutcomeForm leadId={1} version={0} />);
      fireEvent.click(screen.getByRole("button", { name: button }));
      expect(await screen.findByRole("alertdialog")).toBeTruthy();
      expect(screen.getByText(title)).toBeTruthy();
      expect(logOutcome).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
      await vi.waitFor(() => expect(logOutcome).toHaveBeenCalledTimes(1));
    });

  it("no answer saves in one click", async () => {
    render(<OutcomeForm leadId={1} version={0} />);
    fireEvent.click(screen.getByRole("button", { name: "No answer" }));
    await vi.waitFor(() => expect(logOutcome).toHaveBeenCalledTimes(1));
  });

  it("shows the time window select only when Booked is chosen", async () => {
    render(<OutcomeForm leadId={1} version={0} slots={[{ id: 1, label: "Morning" }]} />);
    expect(screen.queryByText("Time window (optional)")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Booked" }));
    expect(await screen.findByText("Time window (optional)")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Time window (optional)" })).toBeTruthy();
  });

  it("booked asks for the wash day only, no second time", async () => {
    render(<OutcomeForm leadId={1} version={0} />);
    fireEvent.click(screen.getByRole("button", { name: "Booked" }));
    await screen.findByRole("button", { name: "Save booked" });
    expect(screen.queryByRole("combobox", { name: "Time" })).toBeNull();
  });

  it("booked without a slot sends no slotId", async () => {
    render(<OutcomeForm leadId={1} version={0} slots={[{ id: 1, label: "Morning" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Booked" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save booked" }));
    await vi.waitFor(() => expect(logOutcome).toHaveBeenCalledTimes(1));
    expect((logOutcome.mock.calls[0] as unknown[])[0]).toMatchObject({ outcome: "booked", slotId: undefined });
  });

  it("booked with a start time sends it with the duration", async () => {
    const times = { dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 };
    render(<OutcomeForm leadId={1} version={0} times={times} />);
    fireEvent.click(screen.getByRole("button", { name: "Booked" }));
    openSelect(await screen.findByRole("combobox", { name: "Start time (optional)" }));
    fireEvent.click(await screen.findByRole("option", { name: "10:15" }));
    fireEvent.click(screen.getByRole("button", { name: "Save booked" }));
    await vi.waitFor(() => expect(logOutcome).toHaveBeenCalledTimes(1));
    expect((logOutcome.mock.calls[0] as unknown[])[0]).toMatchObject({ outcome: "booked", startTime: "10:15", durationMinutes: 90 });
  });
});
