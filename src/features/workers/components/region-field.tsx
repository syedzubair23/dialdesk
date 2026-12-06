"use client";
import { REGION_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import type { AnyControl } from "@/components/field-row";
import { SelectField } from "@/components/select-field";
import { SelectItem } from "@/components/ui/select";
import { REGIONS } from "@/lib/regions";
import type { WorkerFormValues } from "../form-schema";

// Radix Select items can't hold "", so "No region" travels as this sentinel and is stored as "".
const NONE = "none";

/** Which region a worker covers, so workers can be grouped. Optional. */
export function RegionField({ control }: { control: AnyControl<WorkerFormValues> }) {
  return (
    <SelectField control={control} name="region" label={REGION_LABEL} emptyValue={NONE}>
      <SelectItem value={NONE}>{`No ${inline(REGION_LABEL)}`}</SelectItem>
      {REGIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
    </SelectField>
  );
}
