// Shared by DB-backed tests: points at TURSO_TEST_DATABASE_URL and skips when it is not configured.
import { createClient } from "@tursodatabase/serverless/compat";
import { dbConfig } from "@/lib/db-config";

export const hasTestDb = dbConfig("TURSO_TEST") !== null;

export function testClient() {
  return createClient(dbConfig("TURSO_TEST")!);
}
