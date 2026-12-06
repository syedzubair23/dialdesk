import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/** Every date goes through the shared calendar pickers; native date inputs differ per browser and allow typing nonsense. */
const SRC = join(process.cwd(), "src");
const UI = join(SRC, "components", "ui");
const NATIVE = /type=(\{?["'`])?(date|datetime-local)\b/;

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return p === UI ? [] : tsxFiles(p);
    return p.endsWith(".tsx") ? [p] : [];
  });
}

describe("date inputs", () => {
  it("no component uses type=date or datetime-local", () => {
    const offenders = tsxFiles(SRC)
      .filter((p) => NATIVE.test(readFileSync(p, "utf8")))
      .map((p) => relative(SRC, p).split(sep).join("/"));
    expect(offenders).toEqual([]);
  });
});
