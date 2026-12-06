import { timingSafeEqual } from "node:crypto";
import { createClient } from "@tursodatabase/serverless/compat";
import { requireDbConfig } from "@/lib/db-config";
import { logError } from "@/lib/redact";
import { runSweep, type SweepClient } from "@/features/notifications/sweep";

/** Constant-time compare so the secret can't be guessed byte by byte. */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/**
 * The daily notification sweep. Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET` (see vercel.json);
 * any other scheduler can do the same. Without CRON_SECRET set (16+ characters) the route always refuses.
 */
export async function GET(request: Request): Promise<Response> {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const counts = await runSweep(createClient(requireDbConfig()) as unknown as SweepClient);
    return Response.json({ ok: true, counts });
  } catch (e) {
    logError("cron-notify", e);
    return Response.json({ error: "Sweep failed" }, { status: 500 });
  }
}
