/**
 * Accounts are created only by an admin (invite, create-admin script, dev seed), all of which go
 * through Better Auth's admin create-user endpoint. Every other path — Google callback with a
 * client-supplied requestSignUp, email sign-up, internal calls with no request — is refused.
 */
export function allowUserCreate(ctx: { path?: string } | null | undefined): boolean {
  return ctx?.path === "/admin/create-user";
}
