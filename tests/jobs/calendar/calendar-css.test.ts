import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JOB_STATUSES } from "@/features/jobs/types";
import { jobStatusStyle } from "@/features/jobs/job-status";

const css = readFileSync("src/features/jobs/calendar/calendar.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (selector: string) => new RegExp(`${selector.replace(/[.]/g, "\\.")}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";

describe("calendar.css", () => {
  it("scopes every rule under .fc-scope", () => {
    const selectors = css.replace(/\{[^}]*\}/g, ",").split(",").map((s) => s.trim()).filter(Boolean);
    expect(selectors.length).toBeGreaterThan(0);
    for (const sel of selectors) expect(sel, sel).toMatch(/^\.fc-scope\b/);
  });

  it("has no shadows and draws grid lines with --border", () => {
    // The only shadow rule allowed is the one switching the theme's shadows off.
    for (const [, value] of css.matchAll(/box-shadow:\s*([^;}]*)/g)) expect(value.trim()).toBe("none !important");
    expect(css).toMatch(/box-shadow:\s*none !important/);
    expect(rule(".fc-scope")).toMatch(/--fc-classic-border:\s*var\(--border\)/);
  });

  it("status chips get a 1px border in the status text colour", () => {
    for (const s of JOB_STATUSES) {
      const { fg } = jobStatusStyle(s);
      expect(rule(`.fc-scope .job-${s}`), s).toContain(`border-color: ${fg}`);
    }
  });

  it("shades past days with a muted token", () => {
    expect(rule(".fc-scope .fc-day-past")).toMatch(/var\(--muted\)/);
  });
});
