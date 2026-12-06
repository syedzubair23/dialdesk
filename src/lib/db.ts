import "server-only";
import { connect, type Connection } from "@tursodatabase/serverless";
import { withStaleStreamRetry } from "./stale-stream";
import { requireDbConfig } from "./db-config";

let conn: Connection | undefined;

/** The one database connection for server code. Never import from a client component. */
export function db(): Connection {
  if (!conn) {
    conn = withStaleStreamRetry(connect(requireDbConfig()));
  }
  return conn;
}
