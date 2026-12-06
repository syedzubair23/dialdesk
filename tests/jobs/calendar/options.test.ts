import { describe, expect, it } from "vitest";
import { calendarOptions, localNowIso, weekTitle } from "@/features/jobs/calendar/options";

type Fmt = (info: { date: { marker: Date } }) => string;
const marker = (iso: string) => ({ date: { marker: new Date(`${iso}Z`) } });

describe("calendarOptions", () => {
  const o = calendarOptions({ dayStart: "07:00", dayEnd: "19:00", nowIso: "2026-12-01T14:05:00" });

  it("sets the week grid the spec asks for", () => {
    expect(o).toMatchObject({
      initialView: "timeGridWeek", firstDay: 1, allDaySlot: false, slotMinTime: "07:00", slotMaxTime: "19:00",
      slotDuration: "00:30", snapDuration: "00:15", selectable: true, editable: true, droppable: true,
      nowIndicator: true, now: "2026-12-01T14:05:00", timeZone: "UTC", headerToolbar: false, eventMinHeight: 24,
    });
  });

  it("formats day headers like the app (Mon 1 Dec) and time labels as 24-hour 08:00", () => {
    expect((o.dayHeaderFormat as Fmt)(marker("2026-12-01T00:00:00"))).toBe("Tue 1 Dec");
    expect((o.dayHeaderFormat as Fmt)(marker("2026-11-30T00:00:00"))).toBe("Mon 30 Nov");
    expect((o.slotHeaderFormat as Fmt)(marker("2026-12-01T08:00:00"))).toBe("08:00");
    expect((o.slotHeaderFormat as Fmt)(marker("2026-12-01T17:30:00"))).toBe("17:30");
  });
});

describe("nowIndicator uses karachiNow", () => {
  it("now is the Karachi wall time, not the browser clock", () => {
    const nowIso = localNowIso(new Date("2026-12-01T09:05:00Z"));
    expect(nowIso).toBe("2026-12-01T14:05:00");
    expect(calendarOptions({ dayStart: "07:00", dayEnd: "19:00", nowIso }).now).toBe("2026-12-01T14:05:00");
  });

  it("rolls the date over at Karachi midnight", () => {
    expect(localNowIso(new Date("2026-12-01T19:30:00Z"))).toBe("2026-12-02T00:30:00");
  });
});

describe("weekTitle", () => {
  it("names the week from its Monday", () => {
    expect(weekTitle("2026-11-30")).toBe("30 Nov – 6 Dec 2026");
    expect(weekTitle("2026-12-07")).toBe("7 – 13 Dec 2026");
    expect(weekTitle("2026-12-28")).toBe("28 Dec 2026 – 3 Jan 2027");
  });
});
