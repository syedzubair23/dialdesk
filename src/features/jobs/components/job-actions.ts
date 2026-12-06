import type { Job } from "../types";

export type JobAction = "assign" | "done" | "cancel" | "reschedule" | "unassign" | "open";
export type OnAction = (action: JobAction, job: Job) => void;
