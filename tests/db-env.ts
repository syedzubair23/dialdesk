// Shared by DB-backed tests: points at TURSO_TEST_DATABASE_URL and skips when it is not configured.
import { createClient } from "@tursodatabase/serverless/compat";
import { dbConfig } from "@/lib/db-config";
import { withStaleStreamRetry } from "@/lib/stale-stream";

export const hasTestDb = dbConfig("TURSO_TEST") !== null;

let client: ReturnType<typeof createClient> | undefined;

/** One shared compat client (see testDb in fixtures/leads.ts for why), retried when an idle stream expires. */
export function testClient() {
  return (client ??= withStaleStreamRetry(createClient(dbConfig("TURSO_TEST")!)));
}
