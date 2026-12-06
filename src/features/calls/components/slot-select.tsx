"use client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type SlotOption = { id: number; label: string };
const ANY = "any";
type Props = { slots: SlotOption[]; value: number | null; disabled: boolean; onChange: (id: number | null) => void };

/** Optional time window for a booked job; "None" leaves the job without one. */
export function SlotSelect({ slots, value, disabled, onChange }: Props) {
  return (
    <label className="flex flex-col gap-1 text-xs text-subtle-foreground">
      Time window (optional)
      <Select value={value === null ? ANY : String(value)} disabled={disabled}
        onValueChange={(v) => onChange(v === ANY ? null : Number(v))}>
        <SelectTrigger aria-label="Time window (optional)" className="w-44 bg-card"><SelectValue /></SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value={ANY}>None</SelectItem>
          {slots.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>
  );
}
