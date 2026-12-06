"use server";
import { z } from "zod";
import { requireUser } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import type { Result } from "@/lib/result";
import { listNotifications, markAllRead, markRead, type NotificationItem } from "./queries";

const idSchema = z.number().int().positive();
const BUSY = "Too many actions. Wait a minute.";

/** The signed-in user and whether they are under the limit; every action here touches only their own rows. */
async function session() {
  const user = await requireUser();
  return { user, allowed: await rateLimit(`notifications:${user.id}`, 60, 60_000) };
}

/** The user's recent rows, or null when they could not be loaded (so the list can offer a retry instead of "Nothing new"). */
export async function loadNotifications(): Promise<NotificationItem[] | null> {
  const { user, allowed } = await session();
  if (!allowed) return null;
  try {
    return await listNotifications(user.id);
  } catch (e) {
    logError("loadNotifications", e);
    return null;
  }
}

export async function readNotification(raw: unknown): Promise<Result> {
  const { user, allowed } = await session();
  if (!allowed) return { ok: false, error: BUSY };
  const id = idSchema.safeParse(raw);
  if (!id.success) return { ok: false, error: "That notification isn't valid" };
  try {
    await markRead(user.id, id.data, new Date().toISOString());
    return { ok: true };
  } catch (e) {
    logError("readNotification", e);
    return { ok: false, error: "Something went wrong" };
  }
}

export async function readAllNotifications(): Promise<Result> {
  const { user, allowed } = await session();
  if (!allowed) return { ok: false, error: BUSY };
  try {
    await markAllRead(user.id, new Date().toISOString());
    return { ok: true };
  } catch (e) {
    logError("readAllNotifications", e);
    return { ok: false, error: "Something went wrong" };
  }
}
