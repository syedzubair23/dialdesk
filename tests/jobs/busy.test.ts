import { beforeEach, describe, expect, it, vi } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { NOW, TUESDAY, admin, crew, world } from "./world";

// Pass-through spy so one test can blind the pre-check and leave the SQL guard as the only defence.
vi.mock("@/features/jobs/reads", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/features/jobs/reads")>();
  return { ...real, busyWorkers: vi.fn(real.busyWorkers) };
});
const reads = await import("@/features/jobs/reads");
const { assignJob } = await import("@/features/jobs/queries");

describe.skipIf(!hasTestDb)("a done job keeps its workers busy", () => {
  let w: Awaited<ReturnType<typeof world>>;
  let done: number;
  let next: number;
  beforeEach(async () => {
    w = await world();
    done = await addJob({ lead_id: w.leadA, scheduled_date: TUESDAY });
    next = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
    const r = await assignJob(admin, { jobId: done, version: 0, date: TUESDAY, startTime: "08:00", durationMinutes: 90, slotId: null,
      leadWorkerId: w.akram, helperIds: [], helpersNeeded: 0 }, NOW);
    if (!r.ok) throw new Error(r.error);
    await testDb().run("UPDATE jobs SET status = 'done', done_date = ? WHERE id = ?", [TUESDAY, done]);
  });
  const assignNext = () => assignJob(admin, { jobId: next, version: 0, date: TUESDAY, startTime: "09:00", durationMinutes: 60,
    slotId: null, leadWorkerId: w.akram, helperIds: [], helpersNeeded: 0 }, NOW);

  it("refuses via the pre-check", async () => {
    expect(await assignNext()).toEqual({ ok: false, error: "Akram is already on a job then" });
  });

  it("refuses via the SQL guard when the pre-check sees nobody busy", async () => {
    vi.mocked(reads.busyWorkers).mockResolvedValueOnce(new Set());
    expect(await assignNext()).toEqual({ ok: false, error: "Akram is already on a job then" });
    expect(await crew(next)).toEqual([]);
    expect((await testDb().get("SELECT version, status FROM jobs WHERE id = ?", [next]))).toMatchObject({ version: 0, status: "backlog" });
  });
});
