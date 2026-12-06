/**
 * @tursodatabase/serverless keeps a stream "baton" on the connection between requests. After the server expires the
 * stream (a warm Vercel instance after idle), the next request fails with a DatabaseError whose message is exactly
 * "HTTP error! status: 404" (the compat client wraps it in a LibsqlError with that DatabaseError as `cause`). The client
 * clears the baton but does not retry. The server ran none of the statements, so sending them once more is safe.
 * The app never holds an interactive transaction open across calls, so no transaction state is lost either.
 */
const STALE_MESSAGE = "HTTP error! status: 404";

export function isStaleStream(error: unknown): boolean {
  for (let e = error, depth = 0; e instanceof Error && depth < 3; e = e.cause, depth++) {
    if (e.message === STALE_MESSAGE) return true;
  }
  return false;
}

/** Run `fn`; if the stream was stale, run it exactly once more. Any other error, or a second failure, is thrown. */
export async function retryStaleStream<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (!isStaleStream(error)) throw error;
    return fn();
  }
}

const RETRIED = new Set<PropertyKey>(["execute", "get", "all", "run", "batch"]);

/** The connection with execute/get/all/run/batch retried once on a stale stream (a batch is resent as a whole). */
export function withStaleStreamRetry<T extends object>(conn: T): T {
  return new Proxy(conn, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (!RETRIED.has(prop) || typeof value !== "function") return value;
      return (...args: unknown[]) => retryStaleStream(() => value.apply(target, args));
    },
  });
}
