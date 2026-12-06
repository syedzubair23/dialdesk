import { describe, expect, it } from "vitest";
import { relativeTime } from "@/features/notifications/relative-time";

const NOW = new Date("2026-12-01T10:00:00.000Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

describe("relativeTime", () => {
  it("reads naturally", () => {
    expect(relativeTime(ago(20_000), NOW)).toBe("just now");
    expect(relativeTime(ago(10 * 60_000), NOW)).toBe("10 min ago");
    expect(relativeTime(ago(3 * 3_600_000), NOW)).toBe("3 h ago");
    expect(relativeTime("2026-11-30T09:00:00.000Z", NOW)).toBe("yesterday");
    expect(relativeTime("2026-11-26T09:00:00.000Z", NOW)).toBe("Thu 26 Nov");
  });
  it("uses Karachi dates for yesterday", () => {
    // 20:00Z on 30 Nov is 01:00 on 1 Dec in Karachi, so it is today at 10:00Z, but over 12 h ago.
    expect(relativeTime("2026-11-30T20:00:00.000Z", NOW)).toBe("14 h ago");
    expect(relativeTime("2026-11-30T05:00:00.000Z", NOW)).toBe("yesterday");
  });
});
