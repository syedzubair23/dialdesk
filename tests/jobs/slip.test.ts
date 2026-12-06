import { describe, expect, it } from "vitest";
import { dayDate, jobSlipHref } from "@/features/jobs/slip";
import type { Job } from "@/features/jobs/types";
import type { Slot } from "@/features/settings/queries";

const job = (over: Partial<Job> = {}): Job => ({
  id: 1, lead_id: 1, scheduled_date: "2026-12-02", slot_id: 1, start_time: null, duration_minutes: 90, status: "assigned",
  lead_worker_id: 2, helper_ids: [], helpers_needed: 0, price: null,
  cancel_reason: null, cancel_note: null, done_date: null, done_at: null,
  confirmed_at: null, source: "booking", version: 1,
  lead_name: "Ali Khan", lead_phones: ["0300-1234567"], lead_address: "House 5, Street 3 & Block B, Lahore",
  lead_size: 12.5, lead_region: null, lead_owner_id: "u1",
  ...over,
});

const morning: Slot = { id: 1, label: "Morning", start_time: "08:00", end_time: "12:00", sort: 1, active: true };
const WORKER = { phone: "0321-7654321" };

/** Decodes the ?text= value once, returning the slip text. */
function textOf(href: string): string {
  const i = href.indexOf("?text=");
  return decodeURIComponent(href.slice(i + "?text=".length));
}

describe("dayDate", () => {
  it("reads a calendar date as a short day", () => {
    expect(dayDate("2026-12-02")).toBe("Wed 2 Dec");
    expect(dayDate("2026-11-30")).toBe("Mon 30 Nov");
  });
});

describe("jobSlipHref", () => {
  it("builds a wa.me link to the worker with the slip text", () => {
    const href = jobSlipHref(job(), WORKER, morning)!;
    expect(href.startsWith("https://wa.me/923217654321?text=")).toBe(true);
    expect(textOf(href)).toBe(
      [
        "Wash job: 2 Dec Morning (08:00-12:00)",
        "Customer: Ali Khan",
        "Phone: 0300-1234567",
        "Address: House 5, Street 3 & Block B, Lahore",
        "System size: 12.5 kW",
        `Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("House 5, Street 3 & Block B, Lahore")}`,
      ].join("\n"),
    );
  });

  it("uses the job's exact time when it has one, not its window", () => {
    const first = (href: string | null) => textOf(href!).split("\n")[0];
    expect(first(jobSlipHref(job({ start_time: "09:00", duration_minutes: 90 }), WORKER, morning)))
      .toBe("Wash job: Wed 2 Dec, 09:00-10:30");
    expect(first(jobSlipHref(job({ slot_id: null, start_time: "13:15", duration_minutes: 60 }), WORKER, null)))
      .toBe("Wash job: Wed 2 Dec, 13:15-14:15");
  });

  it("omits the slot when the job has none", () => {
    expect(textOf(jobSlipHref(job({ slot_id: null }), WORKER, null)!).split("\n")[0]).toBe("Wash job: 2 Dec");
  });

  it("round-trips a name with & and Urdu text", () => {
    const name = "Ali & Sons علی";
    const text = textOf(jobSlipHref(job({ lead_name: name }), WORKER, morning)!);
    expect(text).toContain(`Customer: ${name}`);
  });

  it("omits Address and Map lines when the address is missing", () => {
    const text = textOf(jobSlipHref(job({ lead_address: null }), WORKER, morning)!);
    expect(text).not.toContain("Address:");
    expect(text).not.toContain("Map:");
    expect(text.split("\n")).toEqual([
      "Wash job: 2 Dec Morning (08:00-12:00)",
      "Customer: Ali Khan",
      "Phone: 0300-1234567",
      "System size: 12.5 kW",
    ]);
  });

  it("omits the Size line when kW is missing", () => {
    expect(textOf(jobSlipHref(job({ lead_size: null }), WORKER, morning)!)).not.toContain("Size:");
  });

  it("omits Customer and Phone lines when they are missing", () => {
    const text = textOf(jobSlipHref(job({ lead_name: null, lead_phones: [] }), WORKER, morning)!);
    expect(text).not.toContain("Customer:");
    expect(text).not.toContain("Phone:");
  });

  it("returns null when the worker has only a landline", () => {
    expect(jobSlipHref(job(), { phone: "042-3456789" }, morning)).toBeNull();
  });

  it("normalises a 0300 number to the 92 international form", () => {
    const href = jobSlipHref(job(), { phone: "0300-1234567" }, morning)!;
    expect(href.startsWith("https://wa.me/923001234567?text=")).toBe(true);
  });
});
