"use client";
import { useEffect, useState } from "react";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import type { Occupation } from "../occupations";
import type { ScheduleTimes } from "../schedule-times";
import type { Job } from "../types";
import { AssignDialog, type AssignPrefill } from "./assign-dialog";
import { CancelDialog } from "./cancel-dialog";
import { DoneDialog } from "./done-dialog";
import { RescheduleDialog } from "./reschedule-dialog";

export type OpenDialog = { kind: "assign" | "done" | "cancel" | "reschedule"; jobId: number } | null;
type Props = {
  dialog: OpenDialog; latest: Job[]; onClose: () => void; workers: ScheduleWorker[]; slots: Slot[]; occupations: Occupation[]; times: ScheduleTimes;
  cancelReasons: string[]; today: string; prefill?: AssignPrefill;
};

/** Mounts the dialog the admin asked for, always on the latest copy of the job so retries send the fresh version. */
export function JobDialogs({ dialog, latest, onClose, workers, slots, occupations, times, cancelReasons, today, prefill }: Props) {
  // A payment retry outlives the job leaving the list (it is done now), so its job is held until the dialog closes.
  const [held, setHeld] = useState<Job | null>(null);
  const found = dialog ? latest.find((j) => j.id === dialog.jobId) : undefined;
  const job = found ?? (dialog && held?.id === dialog.jobId ? held : undefined);
  const gone = dialog != null && !job;
  useEffect(() => { if (gone) onClose(); }, [gone, onClose]);
  if (!dialog || !job) return null;
  const { kind } = dialog;
  const common = { job, today, open: true, onOpenChange: (open: boolean) => { if (!open) { setHeld(null); onClose(); } } };
  const key = `${kind}-${job.id}`;
  if (kind === "assign") return <AssignDialog key={key} {...common} workers={workers} slots={slots} occupations={occupations} times={times} prefill={prefill} />;
  if (kind === "done") return <DoneDialog key={key} {...common} workers={workers} onRetry={() => setHeld(job)} />;
  if (kind === "cancel") return <CancelDialog key={key} {...common} reasons={cancelReasons} />;
  return <RescheduleDialog key={key} {...common} slots={slots} times={times} />;
}
