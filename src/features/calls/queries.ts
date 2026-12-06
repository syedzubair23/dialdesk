import "server-only";
import { db } from "@/lib/db";
import { localInputToIso } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import { getSettings } from "@/features/settings/queries";
import { dncOpenJobNotes } from "./outcome-notes";
import { sharesPhoneWith } from "./phone-match";
import { bookingStatements, type BookedTime } from "./booking";
import { applyOutcome, type Outcome } from "./outcomes";
import { planOutcomeStatements } from "./plan-outcome";
import type { LogOutcomeInput } from "./schema";

import type { Result } from "@/lib/result";

export type { Result };

// Callers may only log on leads they own; admins on any lead (ownership unchanged).
const UPDATE_LEAD = `
UPDATE leads SET status = CASE WHEN ? IS NOT NULL AND EXISTS (SELECT 1 FROM service_plans WHERE lead_id = leads.id AND active = 1)
                       THEN 'recurring' ELSE COALESCE(?, status) END, dnc = MAX(dnc, ?), wrong_number = MAX(wrong_number, ?),
       next_follow_up_at = ?, owner_id = COALESCE(owner_id, ?), lease_until = NULL,
       version = version + 1, updated_at = ?
 WHERE id = ? AND version = ? AND dnc = 0 AND (owner_id = ? OR ? = 1)`;
const INSERT_CALL = `
INSERT INTO calls (lead_id, user_id, outcome, note, follow_up_at, created_at)
SELECT ?, ?, ?, ?, ?, ? WHERE changes() = 1`;
// Do-not-call follows the person: block every other lead that shares one of their own phones.
const SPREAD_DNC = `
UPDATE leads SET dnc = 1, version = version + 1
 WHERE changes() = 1 AND dnc = 0 AND id != ? AND (SELECT dnc FROM leads WHERE id = ?) = 1
   AND ${sharesPhoneWith("leads")}`;

export async function recordOutcome(user: SessionUser, input: LogOutcomeInput, now = new Date()): Promise<Result> {
  const followUp = input.followUpAt ? new Date(localInputToIso(input.followUpAt)) : undefined;
  const applied = applyOutcome(input.outcome as Outcome, followUp, now);
  const nowIso = now.toISOString();
  const followIso = applied.followUpAt?.toISOString() ?? null;
  const { defaultDurationMinutes } = await getSettings();
  const time: BookedTime | null = applied.bookDate && input.startTime
    ? { startTime: input.startTime, durationMinutes: input.durationMinutes ?? defaultDurationMinutes } : null;
  const statements = [
    { sql: UPDATE_LEAD, args: [applied.status, applied.status, Number(applied.dnc), Number(applied.wrongNumber), followIso, user.id, nowIso,
      input.leadId, input.version, user.id, Number(user.role === "admin")] },
    { sql: INSERT_CALL, args: [input.leadId, user.id, input.outcome, input.note || null, followIso, nowIso] },
    // SPREAD_DNC reads changes() of INSERT_CALL, so it must stay directly after it
    ...(applied.dnc ? [{ sql: SPREAD_DNC, args: [input.leadId, input.leadId, input.leadId] }, ...dncOpenJobNotes(user, input.leadId, nowIso)] : []),
    ...(applied.bookDate ? bookingStatements(user, input.leadId, applied.bookDate, input.slotId ?? null, time, nowIso, defaultDurationMinutes) : []),
    ...planOutcomeStatements(user, input.leadId, input.outcome as Outcome, applied.followUpAt, nowIso, now),
  ];
  await db().batch(statements, "immediate");
  const logged = await db().get("SELECT 1 AS ok FROM calls WHERE lead_id = ? AND user_id = ? AND created_at = ?",
    [input.leadId, user.id, nowIso]);
  if (logged) return { ok: true };
  return explainRejection(user, input);
}

async function explainRejection(user: SessionUser, input: LogOutcomeInput): Promise<Result> {
  const row = await db().get("SELECT owner_id, version FROM leads WHERE id = ?", [input.leadId]);
  if (!row) return { ok: false, error: "This lead no longer exists" };
  if (user.role !== "admin" && row.owner_id !== user.id) return { ok: false, error: "This lead was taken by someone else" };
  return { ok: false, error: "This lead changed. Reload to see the latest." };
}
