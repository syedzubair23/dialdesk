/** The pathname the browser asks to upload to: receipts/<random uuid>.<image extension>. */
export const UPLOAD_PATH = /^receipts\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;
export const UPLOAD_ROUTE = "/api/receipts/upload";
