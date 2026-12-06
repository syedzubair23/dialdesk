import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Source-text guard for modal structure. Limits: it reads JSX as text (no rendering), so it checks
 * order and presence only. A `<Button` anywhere between the content tag and its footer, or after the
 * footer, counts as "action outside the footer". Behaviour is covered by the jsdom tests.
 */
const SRC = join(process.cwd(), "src");
const UI = join(SRC, "components", "ui");
const BASE = join(SRC, "components", "form-dialog.tsx");

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return p === UI ? [] : tsxFiles(p);
    return p.endsWith(".tsx") ? [p] : [];
  });
}

const files = tsxFiles(SRC).map((p) => ({ name: relative(SRC, p).split(sep).join("/"), path: p, src: readFileSync(p, "utf8") }));
const usesDialog = (src: string) => /<(Alert)?DialogContent\b/.test(src);

describe("modal structure", () => {
  it("finds the modals", () => {
    expect(files.filter((f) => usesDialog(f.src)).length).toBeGreaterThanOrEqual(5);
  });

  it("only form-dialog.tsx builds a Dialog (not Alert) from DialogContent", () => {
    const offenders = files.filter((f) => f.path !== BASE && /<DialogContent\b/.test(f.src)).map((f) => f.name);
    expect(offenders).toEqual([]);
  });

  describe.each(files.filter((f) => usesDialog(f.src)).map((f) => [f.name, f] as const))("%s", (_n, f) => {
    const pre = /<AlertDialogContent\b/.test(f.src) ? "Alert" : "";
    const head = f.src.indexOf(`<${pre}DialogHeader`);
    const header = f.src.slice(head, f.src.indexOf(`</${pre}DialogHeader>`));
    const footerAt = f.src.indexOf(`<${pre}DialogFooter`);
    const content = f.src.slice(f.src.indexOf(`<${pre}DialogContent`), footerAt);
    const afterFooter = f.src.slice(f.src.indexOf(`</${pre}DialogFooter>`));

    it("has title and description inside the header", () => {
      expect(head).toBeGreaterThan(-1);
      expect(header).toContain(`<${pre}DialogTitle`);
      expect(header).toContain(`<${pre}DialogDescription`);
    });
    it("has a footer", () => expect(footerAt).toBeGreaterThan(-1));
    it("keeps buttons out of the body", () => {
      expect(content).not.toMatch(/<Button\b/);
      expect(afterFooter.slice(0, afterFooter.indexOf("</" + pre + "DialogContent>"))).not.toMatch(/<Button\b/);
    });
  });

  it("form-dialog.tsx keeps the footer flush inside a scrolling card", () => {
    const src = readFileSync(BASE, "utf8");
    expect(src).toMatch(/<DialogContent className=\{`[^`]*\bp-0\b[^`]*\bflex-col\b|<DialogContent className=\{`[^`]*\bflex-col\b[^`]*\bp-0\b/);
    expect(src).toMatch(/DialogContent className=\{`[^`]*\boverflow-hidden\b/);
    expect(src).toMatch(/<DialogFooter className="[^"]*\bmx-0\b[^"]*\bmb-0\b/);
  });
});
