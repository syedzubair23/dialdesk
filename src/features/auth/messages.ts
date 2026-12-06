const MESSAGES: Record<string, string> = {
  signup_disabled: "This account has not been invited",
  // An invited account exists but Google couldn't be attached to it: don't say "not invited".
  account_not_linked: "Couldn't connect your Google account. Sign in with your password, or ask an admin to resend your invite.",
  INVALID_EMAIL_OR_PASSWORD: "Email or password is wrong",
  BANNED_USER: "This account has been deactivated",
  banned: "This account has been deactivated",
  INVALID_TOKEN: "This link has expired. Ask for a new one.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters",
};

/** Turn an auth error code into words a caller understands; never echo raw details. */
export function authErrorMessage(code: string | null | undefined): string {
  return (code && MESSAGES[code]) || "Sign-in failed. Try again.";
}
