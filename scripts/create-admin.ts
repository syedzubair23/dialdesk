// Usage: npx tsx scripts/create-admin.ts <email> "<name>" [--test]
// Creates the owner account (role admin). A temporary password is printed once; change it
// after first sign-in, or sign in with Google using the same email.
import "./env";
import { randomBytes } from "node:crypto";
import { createClient } from "@tursodatabase/serverless/compat";
import { createAuth } from "../src/lib/auth-config";
import { dbSettings } from "./env";

async function main() {
  const [email, name] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!email || !name) throw new Error("Give an email and a name");
  const auth = createAuth(createClient(dbSettings()));
  const password = randomBytes(12).toString("base64url");
  await auth.api.createUser({ body: { email, name, password, role: "admin" } });
  console.log(`admin ${email} created. Temporary password (shown once): ${password}`);
}

main().catch((e) => { console.error(`create-admin failed: ${e instanceof Error ? e.message : e}`); process.exit(1); });
