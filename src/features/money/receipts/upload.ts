import imageCompression from "browser-image-compression";
import { upload } from "@vercel/blob/client";
import { UPLOAD_ROUTE } from "./upload-path";

export const UPLOAD_FAILED = "Couldn't upload the photo. Try again or save without it.";

/** Shrinks the photo in the browser, puts it in the private Blob store and returns its pathname (never a URL). */
export async function uploadReceipt(file: File): Promise<string> {
  const small = await imageCompression(file, { maxSizeMB: 0.2, maxWidthOrHeight: 1600, fileType: "image/jpeg", useWebWorker: false });
  const blob = await upload(`receipts/${crypto.randomUUID()}.jpg`, small, {
    access: "private", handleUploadUrl: UPLOAD_ROUTE, contentType: "image/jpeg",
  });
  return blob.pathname;
}
