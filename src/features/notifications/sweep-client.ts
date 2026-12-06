import "server-only";
import { createClient } from "@tursodatabase/serverless/compat";
import { requireDbConfig } from "@/lib/db-config";
import { withStaleStreamRetry } from "@/lib/stale-stream";
import type { SweepClient } from "./sweep";

let client: SweepClient | undefined;

/**
 * The libSQL compat client the sweep and the importer use, created once per server (a client per request would leave a
 * stream open on the database each time) and retried like db() when an idle stream expires.
 */
export const sweepClient = (): SweepClient => (client ??= withStaleStreamRetry(createClient(requireDbConfig())) as unknown as SweepClient);
