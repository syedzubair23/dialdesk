"use client";
import config from "@config";
import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { caretAfterDigits, formatCnic, moneyDigits, phoneChars } from "@/lib/input-masks";

type Props = Omit<ComponentProps<"input">, "onChange" | "value"> & { value: string; onChange: (v: string) => void };

export function PhoneInput({ onChange, ...p }: Props) {
  return <Input type="tel" inputMode="tel" maxLength={20} placeholder={config.phone.placeholder} autoComplete="off"
    onChange={(e) => onChange(phoneChars(e.target.value))} {...p} />;
}

/** Digits-only CNIC that formats as you type and keeps the caret on the same digit. */
export function CnicInput({ onChange, ...p }: Props) {
  return <Input inputMode="numeric" maxLength={15} placeholder="12345-1234567-1" autoComplete="off"
    onChange={(e) => {
      const input = e.target;
      const digits = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, "").length;
      onChange(formatCnic(input.value));
      // After React has written the formatted value back, put the caret on the same digit.
      queueMicrotask(() => { const at = caretAfterDigits(input.value, digits); input.setSelectionRange(at, at); });
    }} {...p} />;
}

/** Whole money units with the configured currency prefix; digits only, capped at `max`. */
export function MoneyInput({ onChange, max, className, ...p }: Props & { max: number }) {
  return (
    <div className={`relative ${className ?? ""}`}>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">Rs</span>
      <Input inputMode="numeric" autoComplete="off" className="pl-8" onChange={(e) => onChange(moneyDigits(e.target.value, max))} {...p} />
    </div>
  );
}
