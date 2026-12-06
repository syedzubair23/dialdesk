import { describe, expect, it } from "vitest";
import { inviteEmail, resetEmail } from "@/lib/email-templates";

const URL_ = "https://app.example.pk/api/auth/reset-password/tok123?callbackURL=%2Freset-password";

describe("email templates", () => {
  it("invite links to both setting a password and the sign-in page", () => {
    const m = inviteEmail("Ali", URL_);
    expect(m.html).toContain('href="https://app.example.pk/sign-in"');
    expect(m.html).toContain("tok123");
    expect(m.text).toContain("https://app.example.pk/sign-in");
    expect(m.text).toContain(URL_);
  });
  it("leaves Google out of the invite when Google sign-in is off", () => {
    const saved = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    try {
      const m = inviteEmail("Ali", URL_);
      expect(m.html).not.toContain("Google");
      expect(m.text).not.toContain("Google");
      expect(m.text).toContain(URL_);
    } finally {
      process.env.GOOGLE_CLIENT_ID = saved;
    }
  });
  it("reset has a plain-text version with the link", () => {
    const m = resetEmail("Ali", URL_);
    expect(m.text).toContain(URL_);
    expect(m.html).toContain("tok123");
  });
  it("escapes names", () => {
    expect(inviteEmail("<b>x</b>", URL_).html).not.toContain("<b>x</b>");
  });
});
