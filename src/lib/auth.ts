import "server-only";
import { createClient } from "@tursodatabase/serverless/compat";
import { createAuth, type Auth } from "./auth-config";
import { requireDbConfig } from "./db-config";
import { withStaleStreamRetry } from "./stale-stream";

let instance: Auth | undefined;

/** Created on first request, not at build time (build has no database settings). */
export function getAuth(): Auth {
  if (!instance) {
    // Retried like db(): an idle connection's stream expires, and the first query after that must not fail sign-in.
    instance = createAuth(withStaleStreamRetry(createClient(requireDbConfig())));
  }
  return instance;
}
