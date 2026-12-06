import "server-only";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/guard-core";

export const STALE = "This changed. Reload to see the latest.";
export const NOT_OWNER = "Only the lead's caller or an admin can change the plan";
export const DNC = "This customer is do-not-call";
export const NO_LEAD = "This lead no longer exists";

/** SQL true while the lead exists, is callable and belongs to the user (any lead for an admin). Args: see leadOkArgs. */
export const LEAD_OK = "EXISTS (SELECT 1 FROM leads WHERE id = ? AND dnc = 0 AND (owner_id = ? OR ? = 1))";

export const leadOkArgs = (user: SessionUser, leadId: number) => [leadId, user.id, user.role === "admin" ? 1 : 0];

/** Why this user cannot change this lead's plan right now, or null when they can. */
export async function whyNot(user: SessionUser, leadId: number): Promise<string | null> {
  const lead = await db().get("SELECT owner_id, dnc FROM leads WHERE id = ?", [leadId]);
  if (!lead) return NO_LEAD;
  if (user.role !== "admin" && lead.owner_id !== user.id) return NOT_OWNER;
  if (Number(lead.dnc) === 1) return DNC;
  return null;
}
