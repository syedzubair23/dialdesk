import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { world } from "./world";

/** The backfill statements of 0013, re-run over rows that still lack a time. */
const backfill = readFileSync(path.resolve(__dirname, "../../db/migrations/0013_job_times.sql"), "utf8")
  .split(";").map((s) => s.trim()).filter((s) => /^(--[^\n]*\n)*\s*UPDATE/i.test(s));

describe.skipIf(!hasTestDb)("job times migration", () => {
  beforeEach(async () => { await world(); });

  it("backfill: slotted jobs take the slot window, assigned jobs without one 09:00, backlog stays null", async () => {
    const lead = Number((await testDb().get("SELECT id FROM leads LIMIT 1")).id);
    const morning = await addJob({ lead_id: lead, status: "assigned", slot_id: 1 });
    const bare = await addJob({ lead_id: lead, status: "assigned" });
    const waiting = await addJob({ lead_id: lead });
    expect(backfill.length).toBeGreaterThan(0);
    for (const sql of backfill) await testDb().run(sql);
    const row = async (id: number) => testDb().get("SELECT start_time, duration_minutes FROM jobs WHERE id = ?", [id]);
    expect(await row(morning)).toMatchObject({ start_time: "08:00", duration_minutes: 240 });
    expect(await row(bare)).toMatchObject({ start_time: "09:00", duration_minutes: 90 });
    expect(await row(waiting)).toMatchObject({ start_time: null, duration_minutes: 90 });
    for (const sql of backfill) await testDb().run(sql); // re-runnable
    expect(await row(morning)).toMatchObject({ start_time: "08:00", duration_minutes: 240 });
  });
});
