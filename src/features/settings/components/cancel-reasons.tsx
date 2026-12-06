"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FormError } from "@/components/form-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSettings } from "../actions";
import { listProblem } from "../form-schemas";

const LOCKED = "Other";

/** "Cancel reasons": what workers and admins can pick when a job is cancelled. "Other" always stays. */
export function CancelReasons({ reasons }: { reasons: string[] }) {
  const router = useRouter();
  const [list, setList] = useState(reasons);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function add() {
    const text = draft.trim();
    if (!text) return setError("Write a reason");
    // New reasons go before "Other", which stays last.
    const next = [...list.filter((r) => r !== LOCKED), text, LOCKED];
    const problem = listProblem("cancelReasons", next);
    if (problem) return setError(problem);
    setList(next); setDraft(""); setError(null);
  }
  async function save() {
    setBusy(true);
    const r = await updateSettings({ cancelReasons: list });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast.success("Cancel reasons saved");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cancel reasons</CardTitle>
        <CardDescription>The choices offered when a job is cancelled.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="divide-y rounded-lg border">
          {list.map((r) => (
            <li key={r} className="flex items-center justify-between gap-2 px-3 py-1.5">
              <span className="min-w-0 flex-1 truncate">{r}</span>
              {r === LOCKED
                ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3" />Always available</span>
                : <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${r}`} onClick={() => setList(list.filter((x) => x !== r))}><X /></Button>}
            </li>
          ))}
        </ul>
        <div className="flex max-w-sm items-end gap-2">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="new-reason">Add a reason</Label>
            <Input id="new-reason" value={draft} maxLength={60} autoComplete="off" onChange={(e) => setDraft(e.target.value)}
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
