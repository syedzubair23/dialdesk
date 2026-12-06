import { retryStaleStream } from "./stale-stream";

type Result = { columns: string[]; rows: ArrayLike<unknown>[]; rowsAffected: number; lastInsertRowid?: unknown };
type Executor = { execute: (stmt: any) => Promise<Result> }; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * The serverless compat client returns rows whose column names are hidden properties.
 * Kysely/Better Auth copy rows with spread, which drops them, so turn each row into a
 * plain object keyed by column name. A stale stream (see stale-stream.ts) is retried once.
 */
export function plainRows<T extends Executor>(client: T): T {
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop !== "execute") return Reflect.get(target, prop, receiver);
      return async (stmt: unknown) => {
        const r = await retryStaleStream(() => target.execute(stmt));
        const rows = r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])));
        return { ...r, columns: r.columns, rows, rowsAffected: r.rowsAffected, lastInsertRowid: r.lastInsertRowid };
      };
    },
  });
}
