import { loadEnvConfig } from "@next/env";

/**
 * Development only: read .env from the project folder (Next does this too; doing it here first lets the defaults below
 * see the values) and set safe local defaults.
 */
export function loadDevEnv(dir = process.cwd()): void {
  if (process.env.NODE_ENV === "production") return;
  loadEnvConfig(dir, true, { info: () => {}, error: console.error }, true);
  process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
  // Print emails instead of sending them; set EMAIL_SINK=resend to send for real from localhost.
  if (!process.env.EMAIL_SINK) process.env.EMAIL_SINK = "console";
}
