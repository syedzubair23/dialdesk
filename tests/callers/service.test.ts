import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { hasTestDb, testClient } from "../db-env";
import { createAuth } from "@/lib/auth-config";
import { deleteInvite, inviteCaller, sendAccessEmail, setActive, setPassword, setRole } from "@/features/callers/service";

const auth = hasTestDb ? createAuth(testClient(), { baseURL: "http://localhost:3000", secret: "test-only-secret-for-vitest-000000000000" }) : null;
const unique = () => `c${Date.now()}${Math.floor(Math.random() * 1000)}@dialdesk.test`;
const sent: { subject: string; html: string }[] = [];
const realFetch = globalThis.fetch;
let emailStatus = 200;
const idOf = async (email: string) =>
  String((await testClient().execute({ sql: "SELECT id FROM user WHERE email = ?", args: [email] })).rows[0].id);

describe.skipIf(!hasTestDb)("callers service", () => {
  beforeAll(() => {
    process.env.RESEND_API_KEY = "test-only-not-a-real-credential-000";
    process.env.EMAIL_FROM = "Dialdesk <no-reply@example.com>";
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).startsWith("https://api.resend.com")) {
        if (emailStatus !== 200) return new Response("{}", { status: emailStatus });
        sent.push(JSON.parse(String(init?.body)));
        return new Response("{}", { status: 200 });
      }
      return realFetch(url, init);
    }));
  });
  afterEach(() => { sent.length = 0; emailStatus = 200; });
  afterAll(async () => {
    const pattern = "c1%@dialdesk.test";
    await testClient().execute({ sql: "DELETE FROM leads WHERE lead_key LIKE 'invite-test:%'", args: [] });
    for (const t of ["session", "account"]) {
      await testClient().execute({ sql: `DELETE FROM ${t} WHERE userId IN (SELECT id FROM user WHERE email LIKE ?)`, args: [pattern] });
    }
    await testClient().execute({ sql: "DELETE FROM user WHERE email LIKE ?", args: [pattern] });
  });

  it("invited email can sign in with password", async () => {
    const email = unique();
    const r = await inviteCaller(auth!, { email, name: "New Caller", role: "caller" });
    expect(r).toEqual({ ok: true, emailed: true });
    expect(sent[0].subject).toBe("You have been invited to Dialdesk");
    const token = sent[0].html.match(/reset-password\/([^?"'&]+)/)?.[1];
    expect(token).toBeTruthy();
    await auth!.api.resetPassword({ body: { newPassword: "first-password-123", token: token! } });
    const s = await auth!.api.signInEmail({ body: { email, password: "first-password-123" } });
    expect(s.user.email).toBe(email);
  });

  it("inviting an existing email is refused", async () => {
    const email = unique();
    await inviteCaller(auth!, { email, name: "A", role: "caller" });
    expect(await inviteCaller(auth!, { email, name: "A", role: "caller" })).toEqual({ ok: false, error: "That email is already invited" });
  });

  it("admin-set password works and is at least 10 characters", async () => {
    const email = unique();
    await inviteCaller(auth!, { email, name: "B", role: "admin" });
    const user = await testClient().execute({ sql: "SELECT id, role FROM user WHERE email = ?", args: [email] });
    expect(user.rows[0].role).toBe("admin");
    const id = String(user.rows[0].id);
    expect(await setPassword(auth!, { userId: id, password: "short" })).toEqual({ ok: false, error: "Use at least 10 characters" });
    expect(await setPassword(auth!, { userId: id, password: "admin-set-password-1" })).toEqual({ ok: true });
    expect((await auth!.api.signInEmail({ body: { email, password: "admin-set-password-1" } })).user.email).toBe(email);
  });

  it("admin-set password signs the user out everywhere", async () => {
    const email = unique();
    await inviteCaller(auth!, { email, name: "D", role: "caller" });
    const id = String((await testClient().execute({ sql: "SELECT id FROM user WHERE email = ?", args: [email] })).rows[0].id);
    await setPassword(auth!, { userId: id, password: "old-password-123" });
    await auth!.api.signInEmail({ body: { email, password: "old-password-123" } });
    await setPassword(auth!, { userId: id, password: "new-password-456" });
    const n = await testClient().execute({ sql: "SELECT COUNT(*) AS n FROM session WHERE userId = ?", args: [id] });
    expect(Number(n.rows[0].n)).toBe(0);
  });

  it("self-service reset revokes other sessions", () => {
    expect(auth!.options.emailAndPassword?.revokeSessionsOnPasswordReset).toBe(true);
  });

  it("set role makes a caller an admin and back", async () => {
    const email = unique();
    await inviteCaller(auth!, { email, name: "E", role: "caller" });
    const id = String((await testClient().execute({ sql: "SELECT id FROM user WHERE email = ?", args: [email] })).rows[0].id);
    const role = async () => (await testClient().execute({ sql: "SELECT role FROM user WHERE id = ?", args: [id] })).rows[0].role;
    expect(await setRole(auth!, { userId: id, role: "admin" })).toEqual({ ok: true });
    expect(await role()).toBe("admin");
    await setRole(auth!, { userId: id, role: "caller" });
    expect(await role()).toBe("user");
  });

  it("deactivate revokes sessions", async () => {
    const email = unique();
    await inviteCaller(auth!, { email, name: "C", role: "caller" });
    const id = String((await testClient().execute({ sql: "SELECT id FROM user WHERE email = ?", args: [email] })).rows[0].id);
    await setPassword(auth!, { userId: id, password: "caller-password-12" });
    await auth!.api.signInEmail({ body: { email, password: "caller-password-12" } });
    await setActive(auth!, { userId: id, active: false });
    const sessions = await testClient().execute({ sql: "SELECT COUNT(*) AS n FROM session WHERE userId = ?", args: [id] });
    expect(Number(sessions.rows[0].n)).toBe(0);
    await expect(auth!.api.signInEmail({ body: { email, password: "caller-password-12" } })).rejects.toThrow();
    await setActive(auth!, { userId: id, active: true });
    expect((await auth!.api.signInEmail({ body: { email, password: "caller-password-12" } })).user.email).toBe(email);
  });

  describe("email flow edge cases", () => {
    it("tells the admin when the invite email could not be sent", async () => {
      emailStatus = 500;
      expect(await inviteCaller(auth!, { email: unique(), name: "F", role: "caller" })).toEqual({ ok: true, emailed: false });
    });

    it("resends the invite to someone who has not set a password", async () => {
      const email = unique();
      await inviteCaller(auth!, { email, name: "G", role: "caller" });
      sent.length = 0;
      expect(await sendAccessEmail(auth!, await idOf(email))).toEqual({ ok: true, kind: "invite" });
      expect(sent[0].subject).toBe("You have been invited to Dialdesk");
    });

    it("sends a reset link (not an invite) once they have a password", async () => {
      const email = unique();
      await inviteCaller(auth!, { email, name: "H", role: "caller" });
      await setPassword(auth!, { userId: await idOf(email), password: "has-a-password-1" });
      sent.length = 0;
      expect(await sendAccessEmail(auth!, await idOf(email))).toEqual({ ok: true, kind: "reset" });
      expect(sent[0].subject).toBe("Reset your Dialdesk password");
    });

    it("reports a failed resend instead of claiming success", async () => {
      const email = unique();
      await inviteCaller(auth!, { email, name: "I", role: "caller" });
      emailStatus = 500;
      expect(await sendAccessEmail(auth!, await idOf(email))).toEqual({ ok: false, error: "The email was not sent. Try again, or set a password for them." });
    });

    it("deactivated people get no email, from the admin or the public form", async () => {
      const email = unique();
      await inviteCaller(auth!, { email, name: "J", role: "caller" });
      await setActive(auth!, { userId: await idOf(email), active: false });
      sent.length = 0;
      expect(await sendAccessEmail(auth!, await idOf(email))).toEqual({ ok: false, error: "Reactivate them first" });
      await auth!.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" }, headers: new Headers() });
      expect(sent).toHaveLength(0);
    });

    it("re-inviting a deactivated person says to reactivate", async () => {
      const email = unique();
      await inviteCaller(auth!, { email, name: "K", role: "caller" });
      await setActive(auth!, { userId: await idOf(email), active: false });
      expect(await inviteCaller(auth!, { email, name: "K", role: "caller" }))
        .toEqual({ ok: false, error: "This account is deactivated. Reactivate it instead." });
    });

    it("deletes an invite nobody has used", async () => {
      const email = unique();
      await inviteCaller(auth!, { email, name: "L", role: "caller" });
      expect(await deleteInvite(auth!, await idOf(email))).toEqual({ ok: true });
      const n = await testClient().execute({ sql: "SELECT COUNT(*) AS n FROM user WHERE email = ?", args: [email] });
      expect(Number(n.rows[0].n)).toBe(0);
    });

    it("refuses to delete someone who has signed in or owns leads", async () => {
      const used = unique();
      await inviteCaller(auth!, { email: used, name: "M", role: "caller" });
      await setPassword(auth!, { userId: await idOf(used), password: "used-account-123" });
      expect(await deleteInvite(auth!, await idOf(used))).toEqual({ ok: false, error: "They have already used their account. Deactivate them instead." });

      const owner = unique();
      await inviteCaller(auth!, { email: owner, name: "N", role: "caller" });
      await testClient().execute({ sql: "INSERT INTO leads (lead_key, owner_id) VALUES (?, ?)", args: [`invite-test:${owner}`, await idOf(owner)] });
      expect(await deleteInvite(auth!, await idOf(owner))).toEqual({ ok: false, error: "They have already used their account. Deactivate them instead." });
    });
  });
});

describe("Google sign-in for invited people", () => {
  it("does not require a verified local email before linking Google (admins create every account)", () => {
    const linking = createAuth({}, { baseURL: "http://localhost:3000", secret: "test-only-secret-for-vitest-000000000000" })
      .options.account?.accountLinking;
    expect(linking?.enabled).toBe(true);
    expect(linking?.trustedProviders).toEqual(["google"]);
    expect(linking?.requireLocalEmailVerified).toBe(false);
  });
});
