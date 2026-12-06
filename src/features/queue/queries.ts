import "server-only";
import { db } from "@/lib/db";
import { toLead, type Lead } from "@/lib/lead";

import { DEFAULT_QUEUE_REGIONS, type QueueRegion } from "./filters";
import { REGIONS } from "@/lib/regions";

export const LEASE_MINUTES = 30;

const ACTIVE_LEASE = "owner_id = ? AND lease_until > ? AND status = 'new' AND dnc = 0";

/**
 * A number is only called once. A lead needs at least one number that no other lead has already
 * used up: called (any status but new), blocked (do not call) or being called right now (live
 * lease). So leads with no number never come up either. Uses lead_phones (0005_lead_phones.sql).
 */
const HAS_FRESH_NUMBER = `EXISTS (
      SELECT 1 FROM lead_phones mine
       WHERE mine.lead_id = leads.id
         AND NOT EXISTS (SELECT 1 FROM lead_phones other JOIN leads o ON o.id = other.lead_id
                          WHERE other.digits = mine.digits AND other.lead_id != leads.id
                            AND (o.status != 'new' OR o.dnc = 1 OR o.lease_until > ?)))`;

/**
 * Every region picked means no region filter at all, so leads whose region is empty or not in the config list are
 * called too. Otherwise only the picked ones. The values to bind are `regionArgs(regions)`.
 */
const allRegions = (regions: readonly QueueRegion[]) => REGIONS.every((r) => regions.includes(r));
export const regionArgs = (regions: readonly QueueRegion[]): readonly string[] => (allRegions(regions) ? [] : regions);

/** Walks ix_leads_claim in score order and stops at the first match. Params: now, ...regionArgs(regions), now. */
export function pickNext(regions: readonly QueueRegion[]) {
  const args = regionArgs(regions);
  return `SELECT id FROM leads
    WHERE status = 'new' AND dnc = 0 AND (owner_id IS NULL OR lease_until < ?)
      ${args.length ? `AND region IN (${args.map(() => "?").join(", ")})` : ""}
      AND ${HAS_FRESH_NUMBER}
    ORDER BY score DESC, id LIMIT 1`;
}

/** The lead this caller already holds (reload, second tab), if the lease is still live. */
export async function currentLease(userId: string, now = new Date()): Promise<Lead | null> {
  const row = await db().get(
    `SELECT * FROM leads WHERE ${ACTIVE_LEASE}
      ORDER BY lease_until DESC LIMIT 1`,
    [userId, now.toISOString()],
  );
  return row ? toLead(row) : null;
}

/**
 * Atomically take the best unowned lead (architecture.md § Lead assignment). One UPDATE, so two
 * callers pressing at the same moment always get different leads.
 */
export async function claimNextLead(userId: string, now = new Date(), regions = DEFAULT_QUEUE_REGIONS): Promise<Lead | null> {
  const held = await currentLease(userId, now);
  if (held) return held;
  const nowIso = now.toISOString();
  const until = new Date(now.getTime() + LEASE_MINUTES * 60_000).toISOString();
  const rows = await db().all(
    `UPDATE leads SET owner_id = ?, lease_until = ?, version = version + 1, updated_at = ?
      WHERE id = (${pickNext(regions)})
        AND (owner_id IS NULL OR lease_until < ?)
        AND NOT EXISTS (SELECT 1 FROM leads WHERE ${ACTIVE_LEASE})
      RETURNING *`,
    [userId, until, nowIso, nowIso, ...regionArgs(regions), nowIso, nowIso, userId, nowIso],
  );
  return rows.length ? toLead(rows[0]) : currentLease(userId, now);
}

/** Whether any lead could be claimed right now (cheap: indexed, LIMIT 1). */
export async function hasClaimable(now = new Date(), regions = DEFAULT_QUEUE_REGIONS): Promise<boolean> {
  const row = await db().get(pickNext(regions), [now.toISOString(), ...regionArgs(regions), now.toISOString()]);
  return Boolean(row);
}
