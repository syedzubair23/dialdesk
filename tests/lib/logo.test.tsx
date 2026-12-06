import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { LogoMark } from "@/components/logo-mark";

describe("logo", () => {
  it("favicon file matches the logo component", () => {
    const file = readFileSync(path.resolve(__dirname, "../../src/app/icon.svg"), "utf8").trim();
    expect(file).toBe(renderToStaticMarkup(<LogoMark standalone />));
  });
});
