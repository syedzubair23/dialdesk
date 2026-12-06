import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { phoneNotes } from "@/features/leads/phone-notes";

const NOW = new Date("2026-11-29T10:00:00Z");
const P = "0300-5550001";

describe.skipIf(!hasTestDb)("phoneNotes", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    ids = await resetLeads([
      { key: "me", phones: [P, "0300-5550002"] },
      { key: "called", name: "Ali Khan", status: "interested", owner_id: "u1", phones: [P] },
      { key: "untouched", phones: [P] },
    ]);
  });

  it("lists other leads that already used a number, not untouched ones", async () => {
    const notes = await phoneNotes(ids.me, NOW);
    expect(notes["03005550001"].others).toEqual([
      expect.objectContaining({ id: ids.called, name: "Ali Khan", status: "interested", dnc: false, live: false }),
    ]);
    expect(notes["03005550001"].installerCount).toBeNull();
    expect(notes["03005550002"]).toBeUndefined();
  });

  it("marks installer numbers with how many leads carry them", async () => {
    await testDb().run("INSERT INTO shared_phones (digits, lead_count) VALUES ('03005550001', 42)");
    expect((await phoneNotes(ids.me, NOW))["03005550001"].installerCount).toBe(42);
  });
});
