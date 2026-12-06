// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const undoDone = vi.fn<(raw: unknown) => Promise<{ ok: boolean; keptNextJob?: boolean; planKept?: boolean }>>(async () => ({ ok: true }));
const toast = { success: vi.fn(), warning: vi.fn(), error: vi.fn() };
vi.mock("@/features/jobs/actions", () => ({ undoDone }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { UndoDoneButton } = await import("@/features/jobs/components/undo-done-button");

describe("UndoDoneButton", () => {
  afterEach(() => { cleanup(); undoDone.mockClear(); Object.values(toast).forEach((f) => f.mockClear()); });

  it("asks first, then sends the job's version", async () => {
    render(<UndoDoneButton job={{ id: 7, version: 3 }} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo done" }));
    expect(await screen.findByText("The plan's dates go back to what they were.")).toBeTruthy();
    expect(undoDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Undo done" }).at(-1)!);
    await waitFor(() => expect(undoDone).toHaveBeenCalledWith({ jobId: 7, version: 3 }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Job is back to assigned"));
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("warns when the next wash and the plan were kept", async () => {
    undoDone.mockResolvedValueOnce({ ok: true, keptNextJob: true, planKept: true });
    render(<UndoDoneButton job={{ id: 7, version: 3 }} />);
    fireEvent.click(screen.getByRole("button", { name: "Undo done" }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Undo done" })).at(-1)!);
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("The next wash was already changed; check it on the schedule."));
    expect(toast.warning).toHaveBeenCalledWith("The plan changed since then, so its dates were left as they are.");
  });
});
