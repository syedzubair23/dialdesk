import { describe, expect, it } from "vitest";
import { workerInputSchema } from "@/features/workers/schema";

const base = { name: "Akram", phone: "0300-1234567" };

describe("worker region", () => {
  it("accepts a listed DISCO", () => {
    expect(workerInputSchema.parse({ ...base, region: "LESCO" }).region).toBe("LESCO");
  });
  it("turns empty, null and missing into null", () => {
    for (const region of ["", null, undefined]) expect(workerInputSchema.parse({ ...base, region }).region).toBeNull();
  });
  it("refuses a DISCO that is not in the list", () => {
    const r = workerInputSchema.safeParse({ ...base, region: "NOPE" });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues[0].message).toBe("Pick a DISCO from the list");
  });
});
