import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { MAX_RECEIPT_BYTES, UPLOAD_TOKEN_MS, receiptsEnabled } from "@/features/money/receipts/config";
import { UPLOAD_PATH } from "@/features/money/receipts/upload-path";
import { RECEIPT_TYPES } from "@/features/money/schema";
import { routeAdmin } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";

class BadPath extends Error {}
const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Issues a short-lived token so an admin's browser can put one receipt photo straight into the private Blob store. */
export async function POST(request: Request): Promise<Response> {
  const user = await routeAdmin();
  if (user instanceof Response) return user;
  if (!receiptsEnabled()) return fail("Receipt uploads aren't set up yet", 503);
  if (!(await rateLimit(`receipts:${user.id}`, 60, 60_000))) return fail("Too many actions. Wait a minute.", 429);
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  // Only token requests: no upload-completed callback is configured, so nothing else should arrive here.
  if (body?.type !== "blob.generate-client-token") return fail("Check the details", 400);
  try {
    const result = await handleUpload({
      body, request,
      onBeforeGenerateToken: async (pathname) => {
        if (!UPLOAD_PATH.test(pathname)) throw new BadPath();
        return { allowedContentTypes: [...RECEIPT_TYPES], maximumSizeInBytes: MAX_RECEIPT_BYTES, addRandomSuffix: true,
          allowOverwrite: false, validUntil: Date.now() + UPLOAD_TOKEN_MS };
      },
    });
    return Response.json(result);
  } catch (e) {
    if (e instanceof BadPath) return fail("Check the details", 400);
    logError("receiptUpload", e);
    return fail("Something went wrong", 500);
  }
}
