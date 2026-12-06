"use client";
import type { FieldPath, FieldValues } from "react-hook-form";
import { FieldRow, type AnyControl } from "@/components/field-row";
import { MoneyInput } from "@/components/masked-inputs";
import { SelectField } from "@/components/select-field";
import { SelectItem } from "@/components/ui/select";
import type { Collector } from "../collectors";
import { METHOD_LABELS } from "../form-schemas";
import { METHODS } from "../schema";
import { ReceiptField } from "./receipt-field";

type Fields = FieldValues & { amount: string; method: string; collectedBy: string; receipt?: File | null };
type Props<T extends Fields> = { control: AnyControl<T>; collectors: Collector[] };

/** Amount, method, who collected it and the optional receipt photo: the part the done dialog and the payment dialog share. */
export function PaymentFields<T extends Fields>({ control, collectors }: Props<T>) {
  const name = (n: keyof Fields) => n as FieldPath<T>;
  return (
    <>
      <FieldRow control={control} name={name("amount")} label="Amount" className="w-44">
        {(f) => <MoneyInput {...f} onChange={f.onChange} max={10_000_000} />}
      </FieldRow>
      <div className="grid grid-cols-2 gap-3">
        <SelectField control={control} name={name("method")} label="Method" placeholder="Pick one">
          {METHODS.map((m) => <SelectItem key={m} value={m}>{METHOD_LABELS[m]}</SelectItem>)}
        </SelectField>
        <SelectField control={control} name={name("collectedBy")} label="Collected by">
          {collectors.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
        </SelectField>
      </div>
      <ReceiptField control={control} />
    </>
  );
}
