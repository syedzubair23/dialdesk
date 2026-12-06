import { describe, expect, it } from "vitest";
import { applyOutcome } from "@/features/calls/outcomes";
import { endOfTodayLocal, localInputToIso, tomorrowAt11Local } from "@/lib/dates";

const NOW = new Date("2026-11-29T10:00:00Z"); // 15:00 in Karachi
const LATER = new Date("2026-12-03T06:00:00Z");

describe("applyOutcome", () => {
  it("no answer → contacted, follow-up tomorrow 11:00 Karachi", () => {
    expect(applyOutcome("no_answer", undefined, NOW)).toEqual({ status: "contacted", dnc: false, wrongNumber: false, followUpAt: new Date("2026-11-30T06:00:00Z"), bookDate: null });
  });
  it("no answer keeps a chosen date", () => {
    expect(applyOutcome("no_answer", LATER, NOW).followUpAt).toEqual(LATER);
  });
  it("call back → contacted with the date", () => {
    expect(applyOutcome("call_back", LATER, NOW)).toMatchObject({ status: "contacted", followUpAt: LATER });
  });
  it("interested → interested", () => { expect(applyOutcome("interested", LATER, NOW).status).toBe("interested"); });
  it("booked → booked, no follow-up, wash date is the Karachi day", () => {
    expect(applyOutcome("booked", new Date("2026-12-01T18:30:00Z"), NOW)).toMatchObject({ status: "booked", followUpAt: null, bookDate: "2026-12-01" });
    expect(applyOutcome("call_back", LATER, NOW).bookDate).toBeNull();
  });
  it("not interested → no follow-up", () => {
    expect(applyOutcome("not_interested", LATER, NOW)).toEqual({ status: "not_interested", dnc: false, wrongNumber: false, followUpAt: null, bookDate: null });
  });
  it("wrong number flags the phone", () => {
    expect(applyOutcome("wrong_number", undefined, NOW)).toEqual({ status: "not_interested", dnc: false, wrongNumber: true, followUpAt: null, bookDate: null });
  });
  it("do not call sets dnc and keeps status", () => {
    expect(applyOutcome("dnc", undefined, NOW)).toEqual({ status: null, dnc: true, wrongNumber: false, followUpAt: null, bookDate: null });
  });
  it.each(["call_back", "interested", "booked"] as const)("%s without date is rejected", (o) => {
    expect(() => applyOutcome(o, undefined, NOW)).toThrow("Pick a date");
  });
});

describe("Karachi dates", () => {
  it("tomorrow 11:00 from late evening still means the next Karachi day", () => {
    expect(tomorrowAt11Local(new Date("2026-11-29T20:30:00Z"))).toEqual(new Date("2026-12-01T06:00:00Z"));
  });
  it("end of today uses Pakistan time at 23:30 UTC", () => {
    expect(endOfTodayLocal(new Date("2026-11-29T23:30:00Z")).toISOString()).toBe("2026-11-30T18:59:59.999Z");
  });
  it("a datetime-local value is read as Karachi time", () => {
    expect(localInputToIso("2026-12-01T11:00")).toBe("2026-12-01T06:00:00.000Z");
  });
});
