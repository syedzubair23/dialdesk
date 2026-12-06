import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "@/lib/email";

const FAKE = "test-only-not-a-real-credential-000";

describe("sendEmail", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); delete process.env.RESEND_API_KEY; delete process.env.EMAIL_FROM; delete process.env.EMAIL_SINK; });

  it("reset email is sent with a link and never contains the key", async () => {
    process.env.RESEND_API_KEY = FAKE;
    process.env.EMAIL_FROM = "Dialdesk <no-reply@example.com>";
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await sendEmail({ to: "c@example.com", subject: "Reset", html: "<a href='https://app/reset?t=1'>Reset</a>" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe(`Bearer ${FAKE}`);
    expect(init.redirect).toBe("error");
    expect(init.body).toContain("https://app/reset?t=1");
    expect(init.body).not.toContain(FAKE);
  });

  it("failure message never contains the key", async () => {
    process.env.RESEND_API_KEY = FAKE;
    process.env.EMAIL_FROM = "x@example.com";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(`bad key ${FAKE}`, { status: 401 })));
    await expect(sendEmail({ to: "c@example.com", subject: "s", html: "h" })).rejects.toThrow(/Email not sent \(401\)/);
    await expect(sendEmail({ to: "c@example.com", subject: "s", html: "h" })).rejects.not.toThrow(new RegExp(FAKE));
  });

  it("with EMAIL_SINK=console it prints the email and calls nobody", async () => {
    process.env.RESEND_API_KEY = FAKE;
    process.env.EMAIL_FROM = "x@example.com";
    process.env.EMAIL_SINK = "console";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendEmail({ to: "c@example.com", subject: "Set your password", html: "<p>h</p>", text: "Open https://app/reset?t=1" });
    expect(fetchMock).not.toHaveBeenCalled();
    const printed = info.mock.calls.flat().join(" ");
    expect(printed).toContain("c@example.com");
    expect(printed).toContain("Set your password");
    expect(printed).toContain("https://app/reset?t=1");
    expect(printed).not.toContain(FAKE);
  });
});
