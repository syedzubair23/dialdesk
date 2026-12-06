// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const updateName = vi.fn<(a: unknown) => Promise<{ ok: boolean; error?: string }>>(async () => ({ ok: true }));
const changePassword = vi.fn<(a: unknown) => Promise<{ ok: boolean; error?: string; field?: "currentPassword" }>>(async () => ({ ok: true }));
const requestPasswordReset = vi.fn<(a: unknown) => Promise<{ data: object; error: null }>>(async () => ({ data: {}, error: null }));
vi.mock("@/features/profile/actions", () => ({ updateName, changePassword }));
vi.mock("@/lib/auth-client", () => ({ authClient: { requestPasswordReset } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
const { PasswordForm } = await import("@/features/profile/components/password-form");
const { GooglePassword } = await import("@/features/profile/components/google-password");
const { NameForm } = await import("@/features/profile/components/name-form");

function fill(label: string, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }

describe("profile forms", () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it("shows a mismatch under confirm and does not submit", async () => {
    render(<PasswordForm />);
    fill("Current password", "old-password-1");
    fill("New password", "new-password-22");
    fill("Confirm new password", "new-password-23");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Passwords don't match")).toBeTruthy();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it("shows the server's field error under the current password", async () => {
    changePassword.mockResolvedValueOnce({ ok: false, error: "Current password is wrong", field: "currentPassword" });
    render(<PasswordForm />);
    fill("Current password", "old-password-1");
    fill("New password", "new-password-22");
    fill("Confirm new password", "new-password-22");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("Current password is wrong")).toBeTruthy();
  });

  it("submits the name", async () => {
    render(<NameForm name="Z" />);
    fill("Name", "Alex");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(updateName).toHaveBeenCalledWith({ name: "Alex" }));
  });

  it("Google section sends a reset link and confirms", async () => {
    render(<GooglePassword email="z@x.pk" />);
    expect(screen.getByText("You sign in with Google")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Email me a link to set a password" }));
    expect(await screen.findByText(/Check your email/)).toBeTruthy();
    expect(requestPasswordReset).toHaveBeenCalledWith({ email: "z@x.pk", redirectTo: "/reset-password" });
  });

  it("Google section shows an error, not the confirmation, when the request fails", async () => {
    requestPasswordReset.mockResolvedValueOnce({ data: {}, error: { message: "x" } } as never);
    render(<GooglePassword email="z@x.pk" />);
    fireEvent.click(screen.getByRole("button", { name: "Email me a link to set a password" }));
    expect(await screen.findByText("Couldn't send the email. Try again.")).toBeTruthy();
    expect(screen.queryByText(/Check your email/)).toBeNull();
  });
});
