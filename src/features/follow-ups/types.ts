import type { Lead } from "@/lib/lead";

export type FollowUpReason = "call_back" | "service_due" | "confirm_service";

/** `due` is an ISO timestamp for call_back and a YYYY-MM-DD date for the service reasons. */
export type FollowUpItem = { lead: Lead; reason: FollowUpReason; due: string; jobId: number | null;
  /** Version of the lead's plan (service reasons only), needed to snooze it. */ planVersion: number | null };
