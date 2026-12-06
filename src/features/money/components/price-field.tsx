"use client";
import { SERVICE } from "@/lib/labels";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { FormError } from "@/components/form-error";
import { Form } from "@/components/ui/form";
import { MoneyInput } from "@/components/masked-inputs";
import { formatMoney } from "@/lib/format";
import { setJobPriceAction } from "../actions";
import { priceFormSchema } from "../form-schemas";

type Props = { job: { id: number; version: number; price: number | null; status: string } };

/** The price with a button to change it (any job but a cancelled one); an empty price clears it. */
export function PriceField({ job }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(priceFormSchema), mode: "onTouched", defaultValues: { price: job.price == null ? "" : String(job.price) } });

  const submit = form.handleSubmit(async ({ price }) => {
    const r = await setJobPriceAction({ jobId: job.id, version: job.version, price });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    toast.success("Price saved");
    setOpen(false);
    router.refresh();
  });

  return (
    <>
      <span>{job.price == null ? "Not set" : formatMoney(job.price)}</span>
      {job.status !== "cancelled" && <Button type="button" variant="outline" size="sm" className="ml-2 bg-card" onClick={() => setOpen(true)}>Edit price</Button>}
      <Form {...form}>
        <FormDialog open={open} onOpenChange={setOpen} size="sm" onSubmit={submit}
          title="Job price" description={`What the customer is charged for this ${SERVICE}. Leave empty for no price.`}
          footer={<>
            <Button type="button" variant="outline" className="bg-card" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Save price"}</Button>
          </>}>
          <FieldRow control={form.control} name="price" label="Price" className="w-44">
            {(f) => <MoneyInput {...f} onChange={f.onChange} max={10_000_000} />}
          </FieldRow>
          <FormError message={error} />
        </FormDialog>
      </Form>
    </>
  );
}
