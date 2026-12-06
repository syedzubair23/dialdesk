import type { Settings } from "@/features/settings/settings";

/** The working day and the length a new job gets; the schedule page reads these from settings. */
export type ScheduleTimes = Pick<Settings, "dayStart" | "dayEnd" | "defaultDurationMinutes">;
