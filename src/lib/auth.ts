import "server-only";
import { createClient } from "@tursodatabase/serverless/compat";
import { createAuth, type Auth } from "./auth-config";
import { requireDbConfig } from "./db-config";

let instance: Auth | undefined;

/** Created on first request, not at build time (build has no database settings). */
export function getAuth(): Auth {
  if (!instance) {
    instance = createAuth(createClient(requireDbConfig()));
  }
  return instance;
}
