import { createClient } from "@tursodatabase/serverless/compat";
import { routeAdmin } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import { requireDbConfig } from "@/lib/db-config";
import { parseCsv, parseJson } from "@/features/import/parse";
import { importLeads, notifyAdmins, type ImportClient } from "@/features/import/run";

/** Vercel caps a request body at 4.5 MB; bigger files go through `npm run import`. */
export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
const fail = (error: string, status: number) => Response.json({ error }, { status });

/**
 * Admin only. Body: the file's text. `?format=json` for a JSON array (default CSV); `?dryRun=1` only checks it.
 * Answers how many rows are ready, the first 50 problems by line, and (when not a dry run) what changed.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await routeAdmin();
  if (user instanceof Response) return user;
  if (!(await rateLimit(`import:${user.id}`, 20, 60_000))) return fail("Too many imports. Wait a minute.", 429);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMPORT_BYTES) return fail("The file is over 4 MB. Split it, or use npm run import.", 413);
  const body = await request.text();
  if (body.length > MAX_IMPORT_BYTES) return fail("The file is over 4 MB. Split it, or use npm run import.", 413);
  const url = new URL(request.url);
  let parsed;
  try {
    parsed = url.searchParams.get("format") === "json" ? parseJson(body) : parseCsv(body);
  } catch {
    return fail("That file couldn't be read. Check it is CSV with a header row, or a JSON array.", 400);
  }
  const preview = { ready: parsed.rows.length, skipped: parsed.errors.length, errors: parsed.errors.slice(0, 50), unknownColumns: parsed.unknownColumns };
  if (url.searchParams.get("dryRun") === "1" || parsed.rows.length === 0) return Response.json(preview);
  try {
    const client = createClient(requireDbConfig()) as unknown as ImportClient;
    const summary = await importLeads(client, parsed.rows);
    await notifyAdmins(client, summary.inserted);
    return Response.json({ ...preview, summary });
  } catch (e) {
    logError("import", e);
    return fail("The import stopped part way. Leads already written stay; run the same file again to finish.", 500);
  }
}
