import type { LeadStatus } from "./lead-status";

export type Lead = {
  id: number; lead_key: string; consumer_ref: string | null; name: string | null; phones: string[];
  mailing_address: string | null; site_location: string | null; region: string | null; size: number | null;
  first_listed: string | null; last_listed: string | null; source_url: string | null; score: number;
  status: LeadStatus; owner_id: string | null; lease_until: string | null; next_follow_up_at: string | null;
  dnc: boolean; wrong_number: boolean; version: number; updated_at?: string;
};

/** Only http(s) links are ever rendered, so an imported `javascript:` value can't run. */
export function safeLink(value: string | null): string | null {
  return value && /^https?:\/\//i.test(value) ? value : null;
}

function parsePhones(value: unknown): string[] {
  try {
    const list = JSON.parse(String(value ?? "[]"));
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

/** Database row → Lead (JSON phones parsed, 0/1 flags as booleans, numbers as numbers). */
export function toLead(row: Record<string, unknown>): Lead {
  return {
    ...(row as unknown as Lead),
    id: Number(row.id),
    phones: parsePhones(row.phones),
    size: row.size == null ? null : Number(row.size),
    score: Number(row.score ?? 0),
    version: Number(row.version ?? 0),
    dnc: Number(row.dnc) === 1,
    wrong_number: Number(row.wrong_number) === 1,
  };
}
