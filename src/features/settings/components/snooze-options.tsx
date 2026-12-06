"use client";
import { SERVICE } from "@/lib/labels";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FormError } from "@/components/form-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { snoozeLabel } from "@/features/plans/snooze-label";
import { updateSettings } from "../actions";
import { listProblem } from "../form-schemas";

/** "Snooze choices": the day counts offered on a service reminder (1 to 5 of them, 1 to 180 days each). */
export function SnoozeOptions({ options }: { options: number[] }) {
  const router = useRouter();
  const [list, setList] = useState(options);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function add() {
    const n = Number(draft);
    const next = [...list, n].sort((a, b) => a - b);
    const problem = !draft ? "Enter a number of days" : list.includes(n) ? "That choice is already there" : listProblem("snoozeOptions", next);
    if (problem) return setError(problem);
    setList(next); setDraft(""); setError(null);
  }
  function remove(days: number) {
    const next = list.filter((d) => d !== days);
    setList(next);
    setError(listProblem("snoozeOptions", next));
  }
  async function save() {
    setBusy(true);
    const r = await updateSettings({ snoozeOptions: list });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast.success("Snooze choices saved");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Snooze choices</CardTitle>
        <CardDescription>{`Callers pick one of these to hide a ${SERVICE} reminder. Keep between 1 and 5.`}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="flex flex-wrap gap-2">
          {list.map((d) => (
            <li key={d}>
              <Badge variant="secondary" className="h-7 gap-1 pr-1 text-sm">
                {snoozeLabel(d)}
                <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${snoozeLabel(d)}`} onClick={() => remove(d)}><X /></Button>
              </Badge>
            </li>
          ))}
        </ul>
        <div className="flex max-w-xs items-end gap-2">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="snooze-days">Add days</Label>
            <Input id="snooze-days" inputMode="numeric" autoComplete="off" value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 3))}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
          </div>
          <Button type="button" variant="outline" className="bg-card" onClick={add}>Add</Button>
        </div>
        <FormError message={error} />
      </CardContent>
      <CardFooter><Button type="button" variant="outline" className="bg-card" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</Button></CardFooter>
    </Card>
  );
}
