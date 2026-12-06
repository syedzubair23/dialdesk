import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { resetService } from "../fixtures/service";
import { DEFAULT_SETTINGS } from "@/features/settings/settings";
import { getSettings, listSlots, saveSettings } from "@/features/settings/queries";

describe.skipIf(!hasTestDb)("settings queries", () => {
  beforeEach(resetService);

  it("empty settings table returns defaults", async () => expect(await getSettings()).toEqual(DEFAULT_SETTINGS));

  it("saved values survive and unknown keys in the table are ignored", async () => {
    await saveSettings({ remindDaysBefore: 5 });
    await testDb().run("INSERT INTO settings VALUES ('junk', '1')");
    expect((await getSettings()).remindDaysBefore).toBe(5);
  });

  it("a corrupt stored value falls back to the default for that key", async () => {
    await testDb().run("INSERT OR REPLACE INTO settings VALUES ('remindDaysBefore', '\"x\"')");
    expect((await getSettings()).remindDaysBefore).toBe(3);
  });

  it("seeded slots come back in sort order", async () =>
    expect((await listSlots()).map((s) => s.label)).toEqual(["Morning", "Afternoon"]));
});
