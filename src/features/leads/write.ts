import "server-only";
import { db } from "@/lib/db";
import { localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import { SHARED_PHONE_MIN, SHARES_DNC } from "@/features/import/sql";
import { defaultScore, leadKey } from "@/features/import/key";
import type { LeadInput } from "./lead-input";
import { APP_NAME } from "@/lib/labels";

type Stmt = { sql: string; args: (string | number | null)[] };
/** `existing` points at the lead that already has this reference or number; `canOpen` says whether this user may open it. */
export type LeadWriteResult = { ok: true; id: number } | { ok: false; error: string; existing?: { id: number; canOpen: boolean } };

const STALE = "This changed. Reload to see the latest.";
const digitsOf = (phones: string[]) => phones.map((p) => p.replace(/\D/g, ""));
const keyOf = (lead: LeadInput) => leadKey({ ...lead, firstSeen: null, lastSeen: null, score: null });

/** Keep shared_phones right for just these numbers (the importer rebuilds the whole table; one lead needs only this). */
function refreshShared(digits: string[]): Stmt[] {
  if (!digits.length) return [];
  const list = digits.map(() => "?").join(", ");
  return [
    { sql: `DELETE FROM shared_phones WHERE digits IN (${list})`, args: digits },
    { sql: `INSERT INTO shared_phones (digits, lead_count) SELECT digits, COUNT(*) FROM lead_phones WHERE digits IN (${list})
             GROUP BY digits HAVING COUNT(*) >= ${SHARED_PHONE_MIN}`, args: digits },
  ];
}

const indexPhones = (id: number | Stmt): Stmt[] => {
  const lead = typeof id === "number" ? { sql: "?", args: [id] } : id;
  return [
    { sql: `DELETE FROM lead_phones WHERE lead_id = ${lead.sql}`, args: lead.args },
    { sql: `INSERT OR IGNORE INTO lead_phones (digits, lead_id)
             SELECT replace(replace(j.value, '-', ''), ' ', ''), l.id FROM leads l, json_each(l.phones) j WHERE l.id = ${lead.sql}`, args: lead.args },
  ];
};

/** Another lead with this key, or (for numbers that aren't shared office lines) one of these numbers. */
async function findExisting(key: string, digits: string[], exceptId: number | null, user: SessionUser) {
  const list = digits.map(() => "?").join(", ");
  const row = await db().get(
    `SELECT id, owner_id FROM leads WHERE lead_key = ? AND id IS NOT ?
     ${digits.length ? `UNION ALL SELECT l.id, l.owner_id FROM lead_phones lp JOIN leads l ON l.id = lp.lead_id
       WHERE lp.digits IN (${list}) AND lp.digits NOT IN (SELECT digits FROM shared_phones) AND l.id IS NOT ?` : ""}
     LIMIT 1`,
    [key, exceptId, ...(digits.length ? [...digits, exceptId] : [])]);
  if (!row) return null;
  return { id: Number(row.id), canOpen: user.role === "admin" || row.owner_id === user.id };
}

/** A caller's new lead is theirs; an admin picks an owner or leaves it for the queue (null). */
export async function createLead(user: SessionUser, lead: LeadInput, ownerId: string | null, now = new Date()): Promise<LeadWriteResult> {
  const key = keyOf(lead);
  const digits = digitsOf(lead.phones);
  const existing = await findExisting(key, digits, null, user);
  if (existing) return { ok: false, error: `This lead is already in ${APP_NAME}`, existing };
  const owner = user.role === "admin" ? ownerId : user.id;
  if (owner && owner !== user.id) {
    const ok = await db().get("SELECT 1 AS x FROM user WHERE id = ? AND COALESCE(banned, 0) = 0", [owner]);
    if (!ok) return { ok: false, error: "Pick an active owner" };
  }
  const phones = JSON.stringify(lead.phones);
  const at = now.toISOString();
  const today = localDate(now);
  const byKey = { sql: "(SELECT id FROM leads WHERE lead_key = ?)", args: [key] };
  const [inserted] = await db().batch([
    { sql: `INSERT INTO leads (lead_key, consumer_ref, name, phones, mailing_address, site_location, region, size, first_listed, last_listed,
              source_url, score, owner_id, dnc, created_at, updated_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, ${SHARES_DNC}, ?, ?) RETURNING id`,
      args: [key, lead.reference, lead.name, phones, lead.address, lead.location, lead.region, lead.size, today, today,
        lead.link, defaultScore(lead.size), owner, phones, at, at] },
    ...indexPhones(byKey),
    ...refreshShared(digits),
  ], "immediate");
  return { ok: true, id: Number(inserted.rows[0].id) };
}

/**
 * Change a lead's details. Admins may edit any lead, callers their own. Status, owner, follow-ups and history stay.
 * A new or changed reference becomes the lead's key, so a later import of that reference updates this lead.
 */
export async function updateLead(user: SessionUser, id: number, version: number, lead: LeadInput, now = new Date()): Promise<LeadWriteResult> {
  const current = await db().get("SELECT lead_key, phones, owner_id FROM leads WHERE id = ?", [id]);
  if (!current || (user.role !== "admin" && current.owner_id !== user.id)) return { ok: false, error: "That lead isn't yours to edit" };
  const key = lead.reference ? `ref:${lead.reference.toUpperCase()}` : String(current.lead_key);
  const digits = digitsOf(lead.phones);
  const existing = await findExisting(key, digits, id, user);
  if (existing) return { ok: false, error: "Another lead already has this reference or number", existing };
  const oldDigits = digitsOf(JSON.parse(String(current.phones ?? "[]")) as string[]);
  const phones = JSON.stringify(lead.phones);
  const [updated] = await db().batch([
    { sql: `UPDATE leads SET lead_key = ?, consumer_ref = ?, name = ?, phones = ?, mailing_address = ?, site_location = ?, region = ?,
              size = ?, source_url = ?, dnc = MAX(dnc, ${SHARES_DNC}), version = version + 1, updated_at = ?
            WHERE id = ? AND version = ? ${user.role === "admin" ? "" : "AND owner_id = ?"} RETURNING id`,
      args: [key, lead.reference, lead.name, phones, lead.address, lead.location, lead.region, lead.size, lead.link, phones,
        now.toISOString(), id, version, ...(user.role === "admin" ? [] : [user.id])] },
    ...indexPhones(id),
    ...refreshShared([...new Set([...oldDigits, ...digits])]),
  ], "immediate");
  return updated.rows.length ? { ok: true, id } : { ok: false, error: STALE };
}
