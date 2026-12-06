export const LEAD_STATUSES = ["new", "contacted", "interested", "booked", "recurring", "not_interested"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type PillStatus = LeadStatus | "dnc";

// Pairs from context/design-system/ui-context.md (tint background + text colour).
const STYLES: Record<PillStatus, { label: string; bg: string; fg: string }> = {
  new: { label: "New", bg: "#F6F5F3", fg: "#494746" },
  contacted: { label: "Contacted", bg: "#E2DDFD", fg: "#5B1880" },
  interested: { label: "Interested", bg: "#FFF7A8", fg: "#6B5A00" },
  booked: { label: "Booked", bg: "#DDF3E4", fg: "#1E6B3A" },
  recurring: { label: "Recurring", bg: "#DCEBFD", fg: "#1559A8" },
  not_interested: { label: "Not interested", bg: "#EAE8E5", fg: "#494746" },
  dnc: { label: "Do not call", bg: "#FBE3E3", fg: "#AF051E" },
};

export function statusStyle(status: PillStatus) {
  return STYLES[status];
}

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && (LEAD_STATUSES as readonly string[]).includes(value);
}
