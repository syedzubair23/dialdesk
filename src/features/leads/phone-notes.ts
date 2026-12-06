import "server-only";
import { db } from "@/lib/db";
import type { LeadStatus } from "@/lib/lead-status";

export type OtherLead = { id: number; name: string | null; status: LeadStatus; dnc: boolean; ownerName: string | null; live: boolean };
export type PhoneNote = { installerCount: number | null; others: OtherLead[] };

/** Same normalisation as lead_phones.digits (db/migrations/0005_lead_phones.sql). */
export const phoneDigits = (phone: string) => phone.replace(/[-\s]/g, "");

/**
 * For each of this lead's numbers: other leads that already used it (called, blocked or being
 * called now) and whether it is a shared number (an office, an agent). Numbers with nothing to say are absent.
 */
export async function phoneNotes(leadId: number, now = new Date()): Promise<Record<string, PhoneNote>> {
  const rows = await db().all(
    `SELECT mine.digits, s.lead_count, o.id, o.name, o.status, o.dnc, o.lease_until, u.name AS owner_name
       FROM lead_phones mine
       LEFT JOIN shared_phones s ON s.digits = mine.digits
       LEFT JOIN lead_phones other ON other.digits = mine.digits AND other.lead_id != mine.lead_id
       LEFT JOIN leads o ON o.id = other.lead_id AND (o.status != 'new' OR o.dnc = 1 OR o.lease_until > ?)
       LEFT JOIN user u ON u.id = o.owner_id
      WHERE mine.lead_id = ?
      ORDER BY o.updated_at DESC`,
    [now.toISOString(), leadId],
  );
  const notes: Record<string, PhoneNote> = {};
  for (const r of rows) {
    const digits = String(r.digits);
    const note = (notes[digits] ??= { installerCount: r.lead_count == null ? null : Number(r.lead_count), others: [] });
    if (r.id == null) continue;
    note.others.push({
      id: Number(r.id), name: (r.name as string | null) ?? null, status: r.status as LeadStatus, dnc: Number(r.dnc) === 1,
      ownerName: (r.owner_name as string | null) ?? null, live: Boolean(r.lease_until && String(r.lease_until) > now.toISOString()),
    });
  }
  for (const [digits, note] of Object.entries(notes)) if (!note.installerCount && !note.others.length) delete notes[digits];
  return notes;
}
