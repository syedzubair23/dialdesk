"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BellOff } from "lucide-react";
import { addDays } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { snoozePlanAction } from "../actions";
import { snoozeLabel } from "../snooze-label";
import { SnoozeDateDialog } from "./snooze-date-dialog";

type Props = { leadId: number; planVersion: number; today: string; options: number[] };

/** Hide a service reminder for a while: the settings' choices, or any date within six months. */
export function SnoozeMenu({ leadId, planVersion, today, options }: Props) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function snooze(until: string): Promise<string | null> {
    setBusy(true);
    const r = await snoozePlanAction({ leadId, planVersion, until })
      .catch((): { ok: false; error: string } => ({ ok: false, error: "Something went wrong" }))
      .finally(() => setBusy(false));
    if (!r.ok) { router.refresh(); return r.error; }
    toast.success("Reminder snoozed");
    router.refresh();
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" className="bg-card" disabled={busy}><BellOff />Snooze</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {options.map((d) => (
            <DropdownMenuItem key={d} onSelect={async () => { const m = await snooze(addDays(today, d)); if (m) toast.error(m); }}>
              {snoozeLabel(d)}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setPicking(true)}>Pick date…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {picking && <SnoozeDateDialog open onOpenChange={setPicking} today={today} onPick={snooze} />}
    </>
  );
}
