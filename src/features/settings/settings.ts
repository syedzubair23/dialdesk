import { z } from "zod";
import { isQuarter, toMinutes } from "@/lib/time";

export const DEFAULT_SETTINGS = {
  defaultIntervalDays: 90,
  remindDaysBefore: 3,
  snoozeOptions: [7, 30],
  dayStart: "07:00",
  dayEnd: "19:00",
  defaultDurationMinutes: 90,
  /** Daily notification sweep: which kinds it writes, and the hour (team time zone) from which it runs. */
  notifyKinds: { unassigned_soon: true, overdue: true, dnc_open_job: true },
  notifyHour: 7,
  cancelReasons: ["Customer not available", "Customer cancelled", "Worker absent", "Weather", "Roof not accessible", "Other"],
};

export type Settings = typeof DEFAULT_SETTINGS;

const reason = z.string().trim().min(1, "Write a reason").max(60, "Keep a reason under 60 characters");
const DAYS = "Use 1 to 180 days";

const quarterBetween = (from: string, to: string, message: string) =>
  z.string().refine((v) => isQuarter(v) && toMinutes(v) >= toMinutes(from) && toMinutes(v) <= toMinutes(to), message);

export const fieldSchemas = {
  defaultIntervalDays: z.number().int("Use 7 to 365 days").min(7, "Use 7 to 365 days").max(365, "Use 7 to 365 days"),
  remindDaysBefore: z.number().int("Use 0 to 30 days").min(0, "Use 0 to 30 days").max(30, "Use 0 to 30 days"),
  snoozeOptions: z.array(z.number().int(DAYS).min(1, DAYS).max(180, DAYS)).min(1, "Keep at least one choice").max(5, "Up to 5 choices"),
  dayStart: quarterBetween("05:00", "12:00", "Use 05:00 to 12:00 in 15-minute steps"),
  dayEnd: quarterBetween("14:00", "23:00", "Use 14:00 to 23:00 in 15-minute steps"),
  defaultDurationMinutes: z.number().int("Use 30 to 480 minutes").min(30, "Use 30 to 480 minutes").max(480, "Use 30 to 480 minutes"),
  notifyKinds: z.object({ unassigned_soon: z.boolean(), overdue: z.boolean(), dnc_open_job: z.boolean() }).strict(),
  notifyHour: z.number().int("Pick an hour").min(0, "Pick an hour").max(23, "Pick an hour"),
  cancelReasons: z.array(reason).min(1, "Keep at least one reason").max(15, "Up to 15 reasons")
    .refine((r) => new Set(r.map((x) => x.toLowerCase())).size === r.length, "Reasons must be unique")
    .refine((r) => r.includes("Other"), 'Must include "Other"'),
};

export const settingsSchema = z.object(fieldSchemas);
