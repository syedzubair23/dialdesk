"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FormError } from "@/components/form-error";
import { SERVICES } from "@/lib/labels";
import { fromMinutes } from "@/lib/time";
import { runSweepNow, updateSettings } from "../actions";

type Kinds = { unassigned_soon: boolean; overdue: boolean; dnc_open_job: boolean };
type Props = { kinds: Kinds; hour: number; lastRun: { at: string; counts: Record<string, number> } | null; timeZone: string };

const KIND_LABELS: [keyof Kinds, string, string][] = [
  ["unassigned_soon", `Unassigned ${SERVICES}`, "Jobs today or tomorrow that still have no worker"],
  ["overdue", "Overdue jobs", "Past jobs never marked Done or never assigned"],
  ["dnc_open_job", "Do-not-call with an open job", "A blocked customer who still has a job booked"],
];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

/** Daily notifications: which kinds the sweep writes, from what hour, when it last ran, and Run now. */
export function NotifySettings({ kinds: saved, hour: savedHour, lastRun, timeZone }: Props) {
  const router = useRouter();
  const [kinds, setKinds] = useState(saved);
  const [hour, setHour] = useState(savedHour);
  const [busy, setBusy] = useState<"save" | "run" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dirty = hour !== savedHour || KIND_LABELS.some(([k]) => kinds[k] !== saved[k]);
  const last = lastRun && new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    .format(new Date(lastRun.at));
  const total = lastRun ? Object.values(lastRun.counts).reduce((a, b) => a + b, 0) : 0;

  const save = async () => {
    setBusy("save"); setError(null);
    const r = await updateSettings({ notifyKinds: kinds, notifyHour: hour });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    toast.success("Daily notification settings saved");
    router.refresh();
  };
  const run = async () => {
    setBusy("run"); setError(null);
    const r = await runSweepNow();
    setBusy(null);
    if (!r.ok) return setError(r.error);
    const n = Object.values(r.counts ?? {}).reduce((a, b) => a + b, 0);
    toast.success(n ? `Checked: ${n} ${n === 1 ? "thing needs" : "things need"} attention` : "Checked: nothing needs attention");
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daily notifications</CardTitle>
        <CardDescription>
          Once a day admins get a bell notification for each of these. It runs on its own the first time an admin opens the app
          after the hour below, or from the cron route if you set one up. Repeats are never sent twice.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="flex flex-col gap-3">
          {KIND_LABELS.map(([key, label, hint]) => (
            <li key={key} className="flex items-start justify-between gap-4">
              <div className="flex flex-col">
                <Label htmlFor={`notify-${key}`}>{label}</Label>
                <span className="text-sm text-muted-foreground">{hint}</span>
              </div>
              <Switch id={`notify-${key}`} checked={kinds[key]} onCheckedChange={(on) => setKinds((k) => ({ ...k, [key]: on }))} />
            </li>
          ))}
        </ul>
        <div className="flex max-w-xs flex-col gap-2">
          <Label htmlFor="notify-hour">Runs from</Label>
          <Select value={String(hour)} onValueChange={(v) => setHour(Number(v))}>
            <SelectTrigger id="notify-hour" aria-label="Runs from" className="w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent position="popper">
              {HOURS.map((h) => <SelectItem key={h} value={String(h)}>{fromMinutes(h * 60)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {last ? `Last ran ${last}: ${total === 0 ? "nothing needed attention" : `${total} ${total === 1 ? "notification" : "notifications"}`}.` : "Hasn't run yet."}
        </p>
        <FormError message={error} />
      </CardContent>
      <CardFooter className="gap-2">
        <Button variant="outline" className="bg-card" disabled={!dirty || busy !== null} onClick={save}>{busy === "save" ? "Saving…" : "Save"}</Button>
        <Button variant="ghost" disabled={busy !== null} onClick={run}>{busy === "run" ? "Checking…" : "Run now"}</Button>
      </CardFooter>
    </Card>
  );
}
