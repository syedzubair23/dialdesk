/**
 * Database settings from the environment. `prefix` "TURSO_TEST" reads TURSO_TEST_DATABASE_URL / TURSO_TEST_AUTH_TOKEN.
 * A local libSQL server (`turso dev`, or the libsql-server Docker image) on localhost needs no token; anything else does.
 */
export function dbConfig(prefix: "TURSO" | "TURSO_TEST" = "TURSO"): { url: string; authToken?: string } | null {
  const url = process.env[`${prefix}_DATABASE_URL`];
  const authToken = process.env[`${prefix}_AUTH_TOKEN`] || undefined;
  if (!url) return null;
  if (!authToken && !isLocal(url)) return null;
  return { url, authToken };
}

export function isLocal(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  } catch {
    return false;
  }
}

/** Throws the same message everywhere when the database settings are missing. */
export function requireDbConfig(prefix: "TURSO" | "TURSO_TEST" = "TURSO") {
  const config = dbConfig(prefix);
  if (!config) throw new Error(`Database is not configured: set ${prefix}_DATABASE_URL (and ${prefix}_AUTH_TOKEN unless it is a localhost URL)`);
  return config;
}
