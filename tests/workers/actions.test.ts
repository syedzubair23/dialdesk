import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
const createWorker = vi.fn();
const updateWorker = vi.fn();
const setWorkerActive = vi.fn();
let role = "admin";
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/guard", () => ({
  requireAdmin: async () => {
    if (role !== "admin") throw new Error("NEXT_REDIRECT");
    return { id: "a1", name: "A", email: "a@x.pk", role: "admin" };
  },
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true }));
vi.mock("@/features/workers/queries", () => ({ createWorker, updateWorker, setWorkerActive }));

const { saveWorker, toggleWorker } = await import("@/features/workers/actions");
const good = { name: "Bilal", phone: "0301-5550001", slots: [{ weekday: 1, slotId: 1 }] };

describe("worker actions", () => {
  beforeEach(() => {
    role = "admin";
    revalidatePath.mockClear(); createWorker.mockReset(); updateWorker.mockReset(); setWorkerActive.mockReset();
  });

  it("a caller cannot save or toggle", async () => {
    role = "caller";
    await expect(saveWorker(good)).rejects.toThrow("NEXT_REDIRECT");
    await expect(toggleWorker({ id: 1, version: 0, active: false })).rejects.toThrow("NEXT_REDIRECT");
    expect(createWorker).not.toHaveBeenCalled();
  });

  it("maps invalid fields to friendly messages", async () => {
    expect(await saveWorker({ ...good, id_number: "123" })).toEqual({ ok: false, error: "Check the CNIC" });
    expect(await saveWorker({ ...good, phone: "042-1234567" })).toEqual({ ok: false, error: "Enter a Pakistani mobile number" });
    expect(await saveWorker({ ...good, name: "A" })).toEqual({ ok: false, error: "Check the worker details" });
    expect(createWorker).not.toHaveBeenCalled();
  });

  it("creates without id, updates with id, revalidates on success only", async () => {
    createWorker.mockResolvedValue({ ok: true, id: 7 });
    expect(await saveWorker(good)).toEqual({ ok: true, id: 7 });
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    updateWorker.mockResolvedValue({ ok: false, error: "x" });
    expect(await saveWorker({ ...good, id: 7, version: 2 })).toEqual({ ok: false, error: "x" });
    expect(updateWorker.mock.calls[0].slice(1, 3)).toEqual([7, 2]);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it("toggle passes through returnedJobs", async () => {
    setWorkerActive.mockResolvedValue({ ok: true, returnedJobs: 2 });
    expect(await toggleWorker({ id: 3, version: 1, active: false })).toEqual({ ok: true, returnedJobs: 2 });
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("unexpected errors become a generic message", async () => {
    createWorker.mockRejectedValue(new Error("boom"));
    expect(await saveWorker(good)).toEqual({ ok: false, error: "Something went wrong" });
  });
});
