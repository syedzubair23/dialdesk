// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { polyfillSelect } from "./dom";

const addJob = vi.fn(async () => ({ ok: true }));
vi.mock("@/features/jobs/actions", () => ({ addJob }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { AddJobDialog } = await import("@/features/jobs/components/add-job-dialog");

const times = { dayStart: "07:00", dayEnd: "19:00", defaultDurationMinutes: 90 };

describe("AddJobDialog", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); addJob.mockClear(); });

  it("sends a null price when the price is left empty", async () => {
    render(<AddJobDialog leadId={5} slots={[{ id: 1, label: "Morning" }]} times={times} today="2030-01-02" />);
    fireEvent.click(screen.getByRole("button", { name: "Add job" }));
    const buttons = await screen.findAllByRole("button", { name: "Add job" });
    fireEvent.click(buttons[buttons.length - 1]);
    await vi.waitFor(() => expect(addJob).toHaveBeenCalledTimes(1));
    expect((addJob.mock.calls[0] as unknown[])[0]).toEqual({ leadId: 5, date: "2030-01-02", startTime: undefined, durationMinutes: 90, slotId: undefined, price: null });
  });

  it("keeps non-digits out of the price", async () => {
    render(<AddJobDialog leadId={5} slots={[]} times={times} today="2030-01-02" />);
    fireEvent.click(screen.getByRole("button", { name: "Add job" }));
    const price = (await screen.findByLabelText("Price (optional)")) as HTMLInputElement;
    fireEvent.change(price, { target: { value: "-12a5" } });
    expect(price.value).toBe("125");
  });
});
