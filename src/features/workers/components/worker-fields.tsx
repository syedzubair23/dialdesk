"use client";
import config from "@config";
import { CnicInput, MoneyInput, PhoneInput } from "@/components/masked-inputs";
import { FieldRow, type AnyControl } from "@/components/field-row";
import { RegionField } from "./region-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WorkerFormValues } from "../form-schema";

/** The text fields of the worker form; each shows its own error under it. */
export function WorkerFields({ control }: { control: AnyControl<WorkerFormValues> }) {
  return (
    <>
      <FieldRow control={control} name="name" label="Name">{(f) => <Input {...f} maxLength={80} autoComplete="off" />}</FieldRow>
      <FieldRow control={control} name="phone" label="Phone">
        {(f) => <PhoneInput {...f} onChange={f.onChange} />}
      </FieldRow>
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldRow control={control} name="area" label="Area">{(f) => <Input {...f} maxLength={80} />}</FieldRow>
        <RegionField control={control} />
        <FieldRow control={control} name="dailyRate" label="Daily rate">
          {(f) => <MoneyInput {...f} onChange={f.onChange} max={100_000} />}
        </FieldRow>
      </div>
      <FieldRow control={control} name="id_number" label={config.worker.idLabel}>
        {(f) => config.worker.idFormat === "cnic" ? <CnicInput {...f} onChange={f.onChange} /> : <Input {...f} maxLength={40} autoComplete="off" />}
      </FieldRow>
      <FieldRow control={control} name="notes" label="Notes">
        {(f) => <Textarea {...f} rows={2} maxLength={1000} />}
      </FieldRow>
    </>
  );
}
