"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import type { Result } from "@/lib/result";
import { createWorker, setWorkerActive, updateWorker } from "./queries";
import { saveWorkerSchema, toggleWorkerSchema, workerErrorMessage } from "./schema";

const BUSY: Result = { ok: false, error: "Too many actions. Wait a minute." };
const FAILED: Result = { ok: false, error: "Something went wrong" };

/** Create a worker, or update one when `id` and `version` are given. */
export async function saveWorker(raw: unknown): Promise<Result & { id?: number }> {
  const user = await requireAdmin();
  if (!(await rateLimit(`workers:${user.id}`, 60, 60_000))) return BUSY;
  const parsed = saveWorkerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: workerErrorMessage(parsed.error) };
  const { id, version, ...input } = parsed.data;
  try {
    let result: Result & { id?: number };
    if (id !== undefined && version !== undefined) result = await updateWorker(user, id, version, input);
    else if (id !== undefined || version !== undefined) return { ok: false, error: "Check the worker details" };
    else result = await createWorker(user, input);
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch (e) {
    logError("saveWorker", e);
    return FAILED;
  }
}

/** Deactivate (returning future jobs to the backlog) or reactivate a worker. */
export async function toggleWorker(raw: unknown): Promise<Result & { returnedJobs?: number }> {
  const user = await requireAdmin();
  if (!(await rateLimit(`workers:${user.id}`, 60, 60_000))) return BUSY;
  const parsed = toggleWorkerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Check the worker details" };
  try {
    const result = await setWorkerActive(user, parsed.data.id, parsed.data.version, parsed.data.active);
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch (e) {
    logError("toggleWorker", e);
    return FAILED;
  }
}
