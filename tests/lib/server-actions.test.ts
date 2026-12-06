import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("use server files", () => {
  it("export only async functions (and types)", () => {
    const offenders: string[] = [];
    for (const file of files(join(process.cwd(), "src"))) {
      const lines = readFileSync(file, "utf8").split(/\r?\n/);
      const first = lines.find((l) => l.trim() && !l.trim().startsWith("//"));
      if (!first || !/^["']use server["'];?$/.test(first.trim())) continue;
      for (const line of lines) {
        if (!/^export\s/.test(line)) continue;
        if (/^export (async function |type |interface )/.test(line)) continue;
        offenders.push(`${file}: ${line}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
