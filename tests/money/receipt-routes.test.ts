import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const adminUser = { id: "admin1", name: "A", email: "a@x", role: "admin" as const };
const routeAdmin = vi.fn<() => Promise<unknown>>(async () => adminUser);
const rateLimit = vi.fn(async () => true);
const receiptPathOf = vi.fn<(id: number) => Promise<string | null>>(async () => null);
const get = vi.fn();
type Opts = { body: { payload: { pathname: string } }; onBeforeGenerateToken: (p: string, c: null, m: boolean) => Promise<unknown> };
// Stands in for Vercel's handleUpload: runs our token callback and echoes the options it returned.
const handleUpload = vi.fn(async (o: Opts) => {
  const options = await o.onBeforeGenerateToken(o.body.payload.pathname, null, false);
  return { type: "blob.generate-client-token", clientToken: "fake", options };
});
vi.mock("@/lib/guard", () => ({ routeAdmin }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit }));
vi.mock("@/features/money/queries", () => ({ receiptPathOf }));
vi.mock("@vercel/blob", () => ({ get }));
vi.mock("@vercel/blob/client", () => ({ handleUpload }));
const upload = await import("@/app/api/receipts/upload/route");
const view = await import("@/app/api/receipts/[paymentId]/route");

const UUID = "0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f";
const ask = (pathname: string, type = "blob.generate-client-token") => upload.POST(new Request("http://x/api/receipts/upload",
  { method: "POST", body: JSON.stringify({ type, payload: { pathname, multipart: false, clientPayload: null } }) }));
const see = (id: string) => view.GET(new Request(`http://x/api/receipts/${id}`), { params: Promise.resolve({ paymentId: id }) });
const deny = (status: number) => routeAdmin.mockResolvedValueOnce(Response.json({ error: "no" }, { status }));

beforeEach(() => { process.env.BLOB_READ_WRITE_TOKEN = "test-token-not-real"; });
afterEach(() => { vi.clearAllMocks(); delete process.env.BLOB_READ_WRITE_TOKEN; });

describe("POST /api/receipts/upload", () => {
  it("refuses signed-out users and callers before issuing a token", async () => {
    deny(401);
    expect((await ask(`receipts/${UUID}.jpg`)).status).toBe(401);
    deny(403);
    expect((await ask(`receipts/${UUID}.jpg`)).status).toBe(403);
    expect(handleUpload).not.toHaveBeenCalled();
  });

  it("gives an admin a token limited to small jpeg/png/webp photos with a random suffix", async () => {
    const res = await ask(`receipts/${UUID}.jpg`);
    expect(res.status).toBe(200);
    expect((await res.json()).options).toMatchObject({ allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
      maximumSizeInBytes: 1_000_000, addRandomSuffix: true, allowOverwrite: false });
    expect(rateLimit).toHaveBeenCalledWith("receipts:admin1", 60, 60_000);
  });

  it("refuses other paths and file types", async () => {
    for (const p of [`receipts/${UUID}.pdf`, `receipts/${UUID}.svg`, `avatars/${UUID}.jpg`, "receipts/guessable.jpg"]) {
      expect((await ask(p)).status, p).toBe(400);
    }
    expect((await ask(`receipts/${UUID}.jpg`, "blob.upload-completed")).status).toBe(400);
  });

  it("is off until a Blob store is connected, and rate-limited", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    expect((await ask(`receipts/${UUID}.jpg`)).status).toBe(503);
    process.env.BLOB_READ_WRITE_TOKEN = "test-token-not-real";
    rateLimit.mockResolvedValueOnce(false);
    expect((await ask(`receipts/${UUID}.jpg`)).status).toBe(429);
  });
});

describe("GET /api/receipts/[paymentId]", () => {
  it("refuses callers and signed-out users without reading anything", async () => {
    deny(401);
    expect((await see("7")).status).toBe(401);
    deny(403);
    expect((await see("7")).status).toBe(403);
    expect(receiptPathOf).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it("404s without a receipt, for a bad id, or when the blob is gone", async () => {
    expect((await see("7")).status).toBe(404);
    expect((await see("abc")).status).toBe(404);
    receiptPathOf.mockResolvedValueOnce("receipts/a.jpg");
    get.mockResolvedValueOnce(null);
    expect((await see("7")).status).toBe(404);
  });

  it("streams the private blob with no-store caching and never exposes its URL", async () => {
    receiptPathOf.mockResolvedValueOnce("receipts/a.jpg");
    get.mockResolvedValueOnce({ statusCode: 200, stream: new Blob(["img"]).stream(), headers: new Headers(),
      blob: { url: "https://store.private.blob.vercel-storage.com/receipts/a.jpg", contentType: "image/jpeg", size: 3 } });
    const res = await see("7");
    expect(get).toHaveBeenCalledWith("receipts/a.jpg", { access: "private" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).toBe("img");
    expect([...res.headers.values()].join(" ")).not.toContain("blob.vercel-storage.com");
  });
});
