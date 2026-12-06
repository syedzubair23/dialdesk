import { describe, expect, it, vi } from "vitest";
import { isStaleStream, retryStaleStream, withStaleStreamRetry } from "@/lib/stale-stream";
import { plainRows } from "@/lib/plain-rows";

// How @tursodatabase/serverless 1.4 reports an expired stream: a DatabaseError (no code) with this message.
// The compat client (Better Auth) wraps it in a LibsqlError with code EXECUTE_ERROR and the DatabaseError as cause.
const stale = () => Object.assign(new Error("HTTP error! status: 404"), { name: "DatabaseError" });
const staleCompat = () => Object.assign(new Error("HTTP error! status: 404"), { name: "LibsqlError", code: "EXECUTE_ERROR", cause: stale() });

/** A fake call that throws the given errors in turn, then returns `value`. */
function flaky<T>(errors: Error[], value: T) {
  return vi.fn(async (...args: unknown[]) => {
    void args;
    const e = errors.shift();
    if (e) throw e;
    return value;
  });
}

describe("isStaleStream", () => {
  it("matches the 404 error from both clients and nothing else", () => {
    expect(isStaleStream(stale())).toBe(true);
    expect(isStaleStream(staleCompat())).toBe(true);
    expect(isStaleStream(new Error("HTTP error! status: 500"))).toBe(false);
    // A local libsql-server reports it in words, sometimes wrapped by the compat client.
    expect(isStaleStream(new Error("The stream has expired due to inactivity"))).toBe(true);
    expect(isStaleStream(new Error("EXECUTE_ERROR", { cause: new Error("The stream has expired due to inactivity") }))).toBe(true);
    expect(isStaleStream(new Error("HTTP error! status: 4040"))).toBe(false);
    expect(isStaleStream(new Error("UNIQUE constraint failed: jobs.id"))).toBe(false);
    expect(isStaleStream("HTTP error! status: 404")).toBe(false);
    expect(isStaleStream(undefined)).toBe(false);
  });
});

describe("retryStaleStream", () => {
  it("retries once after a stale stream and returns the second answer", async () => {
    const fn = flaky([stale()], 7);
    expect(await retryStaleStream(fn)).toBe(7);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("throws when the retry is stale too", async () => {
    const fn = flaky([stale(), stale()], 7);
    await expect(retryStaleStream(fn)).rejects.toThrow("HTTP error! status: 404");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("never retries other errors", async () => {
    const fn = flaky([new Error("HTTP error! status: 500")], 7);
    await expect(retryStaleStream(fn)).rejects.toThrow("status: 500");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("withStaleStreamRetry", () => {
  const fakeConn = () => ({
    get: flaky([stale()], { n: 1 }),
    all: flaky([stale()], [{ n: 1 }]),
    run: flaky([stale()], { changes: 1 }),
    execute: flaky([stale()], { rows: [] }),
    batch: flaky([stale()], [{ rows: [] }]),
    close: vi.fn(),
  });

  it("retries get, all, run, execute and batch once with the same arguments", async () => {
    const c = fakeConn();
    const conn = withStaleStreamRetry(c);
    expect(await conn.get("SELECT ?", [1])).toEqual({ n: 1 });
    expect(await conn.all("SELECT ?", [1])).toEqual([{ n: 1 }]);
    expect(await conn.run("UPDATE x SET y = ?", [1])).toEqual({ changes: 1 });
    expect(await conn.execute("SELECT 1")).toEqual({ rows: [] });
    for (const name of ["get", "all", "run", "execute"] as const) expect(c[name]).toHaveBeenCalledTimes(2);
    expect(c.get.mock.calls).toEqual([["SELECT ?", [1]], ["SELECT ?", [1]]]);
  });

  it("retries a batch as a whole: the same statements and mode go again", async () => {
    const c = fakeConn();
    const stmts = [{ sql: "UPDATE a SET b = 1", args: [] }, { sql: "INSERT INTO c VALUES (1)", args: [] }];
    expect(await withStaleStreamRetry(c).batch(stmts, "immediate")).toEqual([{ rows: [] }]);
    expect(c.batch.mock.calls).toEqual([[stmts, "immediate"], [stmts, "immediate"]]);
  });

  it("does not retry other errors and leaves other members alone", async () => {
    const c = fakeConn();
    c.get = flaky([new Error("SQLITE_BUSY")], { n: 1 });
    const conn = withStaleStreamRetry(c);
    await expect(conn.get("SELECT 1")).rejects.toThrow("SQLITE_BUSY");
    expect(c.get).toHaveBeenCalledTimes(1);
    expect(conn.close).toBe(c.close);
  });
});

describe("plainRows retries a stale stream for Better Auth", () => {
  const result = { columns: ["one"], rows: [[1]], rowsAffected: 0, lastInsertRowid: undefined };

  it("retries execute once", async () => {
    const execute = flaky([staleCompat()], result);
    expect((await plainRows({ execute }).execute("select 1")).rows).toEqual([{ one: 1 }]);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("gives up after a second stale stream and never retries other errors", async () => {
    const twice = flaky([staleCompat(), staleCompat()], result);
    await expect(plainRows({ execute: twice }).execute("select 1")).rejects.toThrow("status: 404");
    expect(twice).toHaveBeenCalledTimes(2);
    const other = flaky([new Error("no such table: user")], result);
    await expect(plainRows({ execute: other }).execute("select 1")).rejects.toThrow("no such table");
    expect(other).toHaveBeenCalledTimes(1);
  });
});
