"use client";
import { useState, type ComponentProps } from "react";
import { CalendarIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isRealDate } from "@/lib/dates";
import { localToYmd, pickerDate, ymdToLocal } from "@/lib/date-labels";

type Props = Omit<ComponentProps<typeof Button>, "value" | "onChange" | "onBlur"> & {
  onBlur?: () => void;
  /** YYYY-MM-DD, or "" for none. */
  value: string; onChange: (value: string) => void;
  /** Days before `min` / after `max` (YYYY-MM-DD) can't be picked. */
  min?: string; max?: string; placeholder?: string;
};

/** Calendar popover that reads and writes YYYY-MM-DD strings. Extra props (id, aria-*, ref, onBlur) go to the trigger. */
export function DatePicker({ value, onChange, min, max, placeholder = "Pick a date", className, onBlur, ...trigger }: Props) {
  const [open, setOpen] = useState(false);
  const selected = isRealDate(value) ? ymdToLocal(value) : undefined;
  const disabled = [...(min ? [{ before: ymdToLocal(min) }] : []), ...(max ? [{ after: ymdToLocal(max) }] : [])];
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) onBlur?.(); }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" {...trigger}
          className={cn("h-10 w-full justify-start gap-2 bg-card px-2.5 font-normal md:h-8", !selected && "text-muted-foreground", className)}>
          <CalendarIcon />{selected ? pickerDate(value) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" weekStartsOn={1} selected={selected} defaultMonth={selected} disabled={disabled} autoFocus
          onSelect={(day) => { if (day) { onChange(localToYmd(day)); setOpen(false); } }} />
      </PopoverContent>
    </Popover>
  );
}
