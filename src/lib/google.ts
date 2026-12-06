/** Google sign-in is on only when both Google OAuth variables are set; otherwise it is password-only. Server-side. */
export const googleEnabled = (): boolean => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
