export const NOTIFICATION_KINDS = ["booking", "unassigned_soon", "overdue", "dnc_open_job", "leads_imported", "leads_moved", "booked_job_changed"] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];
