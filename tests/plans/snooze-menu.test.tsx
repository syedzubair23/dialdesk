// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

const snoozePlanAction = vi.fn<(raw: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true }));
const toast = { success: vi.fn(), error: vi.fn() };
vi.mock("@/features/plans/actions", () => ({ snoozePlanAction }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { SnoozeMenu } = await import("@/features/plans/components/snooze-menu");

const trigger = () => screen.getByRole("button", { name: "Snooze" }) as HTMLButtonElement;

describe("SnoozeMenu", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); snoozePlanAction.mockClear(); Object.values(toast).forEach((f) => f.mockClear()); });

  it("a thrown snooze says so and the menu works again", async () => {
    snoozePlanAction.mockRejectedValueOnce(new Error("Failed to fetch"));
    render(<SnoozeMenu leadId={1} planVersion={0} today="2026-11-30" options={[7]} />);
    openSelect(trigger());
    fireEvent.click(await screen.findByRole("menuitem", { name: /week|7 days/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Something went wrong"));
    await waitFor(() => expect(trigger().disabled).toBe(false));
  });
});
