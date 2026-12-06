import "server-only";

/** Client uploads need the store's read-write token (Vercel sets it when a Blob store is connected). */
export function receiptsEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** How long an upload token from /api/receipts/upload stays valid. */
export const UPLOAD_TOKEN_MS = 5 * 60_000;
/** Compressed photos are ~200 KB; anything over this is refused by Blob itself. */
export const MAX_RECEIPT_BYTES = 1_000_000;
