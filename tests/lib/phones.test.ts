import { describe, expect, it } from "vitest";
import { isMobile, telHref, whatsappHref, maskPhone } from "@/lib/phones";

describe("phones", () => {
  it("tel links use the international form", () => {
    expect(telHref("0300-1234567")).toBe("tel:+923001234567");
    expect(telHref("042-35123456")).toBe("tel:+924235123456");
  });
  it("whatsapp only for mobiles", () => {
    expect(whatsappHref("0321-7654321")).toBe("https://wa.me/923217654321");
    expect(whatsappHref("042-35123456")).toBeNull();
    expect(isMobile("0345-1112223")).toBe(true);
  });
});

describe("maskPhone", () => {
  it("keeps the first four and last two digits so a shared screen never shows a dialable number", () => {
    expect(maskPhone("0300-1234567")).toBe("0300-•••••67");
    expect(maskPhone("042-35123456")).toBe("042-3•••••56");
  });
  it("leaves very short values untouched", () => {
    expect(maskPhone("1234")).toBe("1234");
  });
});
