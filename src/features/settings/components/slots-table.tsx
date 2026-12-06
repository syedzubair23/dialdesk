"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { FormError } from "@/components/form-error";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { clockLabel } from "@/lib/date-labels";
import { upsertSlot } from "../actions";
import type { Slot } from "../queries";
import { SlotDialog } from "./slot-dialog";

/** "Slots": the day's time slots. The switch turns one on or off; Edit and Add open the dialog. */
export function SlotsTable({ slots }: { slots: Slot[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Slot | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [switchOff, setSwitchOff] = useState<Slot | null>(null);

  async function toggle(s: Slot, active: boolean) {
    setError(null);
    const r = await upsertSlot({ id: s.id, label: s.label, start_time: s.start_time, end_time: s.end_time, active });
    if (!r.ok) return setError(r.error);
    toast.success(r.returnedJobs ? `${s.label} is off. ${r.returnedJobs} job${r.returnedJobs === 1 ? "" : "s"} went back to the backlog` : `${s.label} is ${active ? "on" : "off"}`);
    router.refresh();
  }

  const flip = (s: Slot, on: boolean) => { setError(null); if (on) void toggle(s, true); else setSwitchOff(s); };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>Slots</CardTitle>
          <CardDescription>Up to 6 can be on. Switching one off sends its coming jobs back to the backlog.</CardDescription>
        </div>
        <Button variant="outline" className="bg-card" onClick={() => setEditing("new")}>Add slot</Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Starts</TableHead><TableHead>Ends</TableHead><TableHead>On</TableHead><TableHead className="w-16" /></TableRow>
          </TableHeader>
          <TableBody>
            {slots.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{s.label}</TableCell>
                <TableCell className="tabular-nums">{clockLabel(s.start_time)}</TableCell>
                <TableCell className="tabular-nums">{clockLabel(s.end_time)}</TableCell>
                <TableCell><Switch checked={s.active} aria-label={`${s.label} is on`} onCheckedChange={(on) => flip(s, on)} /></TableCell>
                <TableCell><Button variant="ghost" size="sm" onClick={() => setEditing(s)}>Edit</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <FormError message={error} />
      </CardContent>
      <ConfirmDialog open={switchOff !== null} danger title={`Switch off ${switchOff?.label ?? ""}?`} confirm="Switch off"
        body="Its upcoming jobs go back to the backlog for re-assigning." onOpenChange={(o) => { if (!o) setSwitchOff(null); }}
        onConfirm={() => { const s = switchOff; setSwitchOff(null); if (s) void toggle(s, false); }} />
      {editing && <SlotDialog open onOpenChange={(o) => { if (!o) setEditing(null); }} slot={editing === "new" ? null : editing} />}
    </Card>
  );
}
