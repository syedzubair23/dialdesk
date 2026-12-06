import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name === "page.tsx" ? [path] : [];
  });
}

describe("admin pages", () => {
  it("show the not-found page to callers (requireAdminPage), never a thrown error", () => {
    const list = pages(join(process.cwd(), "src/app/(app)/admin"));
    expect(list.length).toBeGreaterThan(0);
    const offenders = list.filter((file) => {
      const src = readFileSync(file, "utf8");
      return !src.includes("requireAdminPage()") || /requireAdmin\(\)/.test(src);
    });
    expect(offenders).toEqual([]);
  });
});
