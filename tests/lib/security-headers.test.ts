import { describe, expect, it } from "vitest";
import { securityHeaders } from "@/lib/security-headers";

const get = (k: string) => securityHeaders.find((h) => h.key.toLowerCase() === k.toLowerCase())?.value;

describe("security headers", () => {
  it("headers include frame-ancestors none and nosniff", () => {
    expect(get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(get("X-Content-Type-Options")).toBe("nosniff");
    expect(get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  });

  it("lets the browser reach only Vercel's Blob API and show local photo previews", () => {
    const directive = (name: string) => get("Content-Security-Policy")!.split("; ").find((d) => d.startsWith(`${name} `));
    expect(directive("connect-src")).toBe("connect-src 'self' https://vercel.com");
    expect(directive("img-src")?.split(" ")).toContain("blob:");
  });

  it("allows Google sign-in to post back", () => {
    expect(get("Content-Security-Policy")).toContain("form-action 'self' https://accounts.google.com");
  });
});
