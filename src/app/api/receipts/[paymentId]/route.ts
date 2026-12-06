import { get } from "@vercel/blob";
import { receiptPathOf } from "@/features/money/queries";
import { RECEIPT_TYPES } from "@/features/money/schema";
import { routeAdmin } from "@/lib/guard";
import { logError } from "@/lib/redact";

const notFound = () => Response.json({ error: "Not found" }, { status: 404 });

/** Streams a payment's receipt photo from the private Blob store. Admins only; the blob URL never reaches the browser. */
export async function GET(_request: Request, ctx: { params: Promise<{ paymentId: string }> }): Promise<Response> {
  const user = await routeAdmin();
  if (user instanceof Response) return user;
  const raw = (await ctx.params).paymentId;
  const id = /^\d{1,15}$/.test(raw) ? Number(raw) : 0;
  if (id <= 0) return notFound();
  try {
    const path = await receiptPathOf(id);
    if (!path) return notFound();
    const blob = await get(path, { access: "private" });
    if (!blob || blob.statusCode !== 200) return notFound();
    const type = (RECEIPT_TYPES as readonly string[]).includes(blob.blob.contentType) ? blob.blob.contentType : "application/octet-stream";
    return new Response(blob.stream, {
      headers: { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline" },
    });
  } catch (e) {
    logError("receiptView", e);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}
