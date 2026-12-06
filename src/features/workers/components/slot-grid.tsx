"use client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

export type WorkerSlot = { weekday: number; slotId: number };
const DAYS = [{ n: 1, label: "Mon" }, { n: 2, label: "Tue" }, { n: 3, label: "Wed" }, { n: 4, label: "Thu" },
  { n: 5, label: "Fri" }, { n: 6, label: "Sat" }, { n: 0, label: "Sun" }];

type Props = { slots: { id: number; label: string }[]; value: WorkerSlot[]; onChange: (next: WorkerSlot[]) => void };

/** Weekday rows by slot columns; ticked cells are the shifts this worker can take. */
export function SlotGrid({ slots, value, onChange }: Props) {
  const has = (weekday: number, slotId: number) => value.some((v) => v.weekday === weekday && v.slotId === slotId);
  const toggle = (weekday: number, slotId: number, on: boolean) =>
    onChange(on ? [...value, { weekday, slotId }] : value.filter((v) => !(v.weekday === weekday && v.slotId === slotId)));
  const fill = () => onChange(DAYS.filter((d) => d.n !== 0).flatMap((d) => slots.map((s) => ({ weekday: d.n, slotId: s.id }))));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">Works on</span>
        <Button type="button" variant="outline" size="sm" className="bg-card" onClick={fill}>Mon–Sat, all slots</Button>
      </div>
      <div className="grid items-center gap-x-4 gap-y-2 rounded-lg border bg-card p-3"
        style={{ gridTemplateColumns: `3rem repeat(${slots.length}, minmax(0, 1fr))` }}>
        <span />
        {slots.map((s) => <span key={s.id} className="text-muted-foreground">{s.label}</span>)}
        {DAYS.map((d) => (
          <div key={d.n} className="contents">
            <span>{d.label}</span>
            {slots.map((s) => (
              <Checkbox key={s.id} aria-label={`${d.label} ${s.label}`} checked={has(d.n, s.id)}
                onCheckedChange={(c) => toggle(d.n, s.id, c === true)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
