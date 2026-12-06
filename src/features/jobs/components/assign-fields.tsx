"use client";
import { REGION_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { Checkbox } from "@/components/ui/checkbox";
import { MenuEmpty } from "@/components/menu-empty";
import type { AnyControl } from "@/components/field-row";
import { FormField, FormItem, FormMessage } from "@/components/ui/form";
import { SelectField } from "@/components/select-field";
import type { AssignFormValues } from "../form-schemas";
import { Label } from "@/components/ui/label";
import { SelectGroup, SelectItem, SelectLabel } from "@/components/ui/select";
import type { WorkerState } from "../occupations";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import { splitByRegion } from "./same-region";

const REASON: Record<WorkerState, string> = { free: " — Free", busy: " — On another job then", off: " — Off then" };

type Lead = { control: AnyControl<AssignFormValues>; workers: ScheduleWorker[]; stateOf: (w: ScheduleWorker) => WorkerState; region: string | null };

export function LeadSelect({ control, workers, stateOf, region }: Lead) {
  const item = (w: ScheduleWorker) => (
    <SelectItem key={w.id} value={String(w.id)} disabled={stateOf(w) === "busy"}>{w.name}{REASON[stateOf(w)]}</SelectItem>
  );
  const groups = splitByRegion(workers, region);
  return (
    <SelectField control={control} name="leadWorkerId" label="Lead worker" placeholder="Choose a worker">
      {groups ? (
        <>
          <SelectGroup><SelectLabel>{`Same ${inline(REGION_LABEL)}`}</SelectLabel>{groups.same.map(item)}</SelectGroup>
          <SelectGroup><SelectLabel>Other workers</SelectLabel>{groups.other.map(item)}</SelectGroup>
        </>
      ) : workers.map(item)}
      {workers.length === 0 && <MenuEmpty>No active workers. Add one under Workers.</MenuEmpty>}
    </SelectField>
  );
}

type Helpers = { control: AnyControl<AssignFormValues>; workers: ScheduleWorker[]; stateOf: (w: ScheduleWorker) => WorkerState; leadId: string; region: string | null };
const MAX_HELPERS = 5;
const FULL = "Up to 5 helpers";

/** Tick up to five helpers; once five are ticked the rest are disabled. */
export function HelperList({ control, workers, stateOf, leadId, region }: Helpers) {
  const others = workers.filter((w) => String(w.id) !== leadId);
  if (others.length === 0) return null;
  const groups = splitByRegion(others, region);
  return (
    <FormField control={control} name="helperIds" render={({ field }) => {
      const value = field.value as number[];
      const toggle = (id: number, on: boolean) => field.onChange(on ? [...value, id] : value.filter((v) => v !== id));
      const row = (w: ScheduleWorker) => {
        const full = value.length >= MAX_HELPERS && !value.includes(w.id);
        return (
          <Label key={w.id} className="min-h-10 font-normal md:min-h-8">
            <Checkbox checked={value.includes(w.id)} disabled={stateOf(w) === "busy" || full} onCheckedChange={(on) => toggle(w.id, on === true)} />
            {w.name}<span className="text-muted-foreground">{full ? ` — ${FULL}` : REASON[stateOf(w)]}</span>
          </Label>
        );
      };
      return (
        <FormItem>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">Helpers</legend>
            {groups ? (
              <>
                <p className="text-xs font-medium text-muted-foreground">{`Same ${inline(REGION_LABEL)}`}</p>{groups.same.map(row)}
                <p className="mt-1 text-xs font-medium text-muted-foreground">Other workers</p>{groups.other.map(row)}
              </>
            ) : others.map(row)}
          </fieldset>
          <FormMessage />
        </FormItem>
      );
    }} />
  );
}
