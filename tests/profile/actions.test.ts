import { beforeEach, describe, expect, it, vi } from "vitest";

const updateUser = vi.fn<(a: unknown) => Promise<{ status: boolean }>>(async () => ({ status: true }));
const changePw = vi.fn<(a: unknown) => Promise<{ token: null }>>(async () => ({ token: null }));
const limit = vi.fn(async () => true);
const hasPassword = vi.fn(async () => true);
const revalidatePath = vi.fn();
const hdrs = new Headers({ cookie: "s=1" });
vi.mock("@/lib/auth", () => ({ getAuth: () => ({ api: { updateUser, changePassword: changePw } }) }));
vi.mock("@/lib/guard", () => ({ requireUser: async () => ({ id: "u1", name: "Z", email: "z@x.pk", role: "caller" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: limit }));
vi.mock("next/headers", () => ({ headers: async () => hdrs }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/features/profile/queries", () => ({ hasPassword }));
const { updateName, changePassword } = await import("@/features/profile/actions");

const good = { currentPassword: "old-password-1", newPassword: "new-password-22", confirm: "new-password-22" };

describe("profile actions", () => {
  beforeEach(() => { vi.clearAllMocks(); limit.mockResolvedValue(true); hasPassword.mockResolvedValue(true); });

  it("trims the name and updates it with the request headers", async () => {
    expect(await updateName({ name: "  Alex Morgan  " })).toEqual({ ok: true });
    expect(updateUser).toHaveBeenCalledWith({ body: { name: "Alex Morgan" }, headers: hdrs });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(limit).toHaveBeenCalledWith("profile:u1", 10, 60_000);
  });

  it("refuses a name of only spaces", async () => {
    expect(await updateName({ name: "   " })).toEqual({ ok: false, error: "Enter your name" });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("refuses 81 characters", async () => {
    expect((await updateName({ name: "a".repeat(81) })).ok).toBe(false);
    expect(updateUser).not.toHaveBeenCalled();
    expect((await updateName({ name: "a".repeat(80) })).ok).toBe(true);
  });

  it("changes the password and revokes other sessions", async () => {
    expect(await changePassword(good)).toEqual({ ok: true });
    expect(changePw).toHaveBeenCalledWith({
      body: { currentPassword: "old-password-1", newPassword: "new-password-22", revokeOtherSessions: true }, headers: hdrs });
  });

  it("wrong current password gives a field error", async () => {
    changePw.mockRejectedValueOnce(Object.assign(new Error("Invalid password"), { body: { code: "INVALID_PASSWORD" } }));
    expect(await changePassword(good)).toEqual({ ok: false, error: "Current password is wrong", field: "currentPassword" });
    expect(updateUser).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("other failures are generic", async () => {
    changePw.mockRejectedValueOnce(new Error("boom"));
    expect(await changePassword(good)).toEqual({ ok: false, error: "Something went wrong" });
  });

  it("refuses a Google-only user without calling changePassword", async () => {
    hasPassword.mockResolvedValue(false);
    expect(await changePassword(good)).toEqual({ ok: false, error: "You sign in with Google" });
    expect(changePw).not.toHaveBeenCalled();
  });

  it("refuses a mismatch or short password", async () => {
    expect((await changePassword({ ...good, confirm: "different-pass" })).ok).toBe(false);
    expect((await changePassword({ ...good, newPassword: "short", confirm: "short" })).ok).toBe(false);
    expect(changePw).not.toHaveBeenCalled();
  });

  it("is rate limited", async () => {
    limit.mockResolvedValue(false);
    expect(await changePassword(good)).toEqual({ ok: false, error: "Too many attempts. Wait a minute." });
    expect(await updateName({ name: "A" })).toEqual({ ok: false, error: "Too many attempts. Wait a minute." });
    expect(changePw).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
  });
});
