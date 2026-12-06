"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldRow } from "@/components/field-row";
import { FormError } from "@/components/form-error";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { updateName } from "../actions";
import { nameSchema } from "../schema";

/** The signed-in user's display name. */
export function NameForm({ name }: { name: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(nameSchema), mode: "onTouched", defaultValues: { name } });
  const busy = form.formState.isSubmitting;

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const r = await updateName(v);
    if (!r.ok) return setError(r.error);
    toast.success("Name saved");
    router.refresh();
  });

  return (
    <Form {...form}>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <CardHeader>
            <CardTitle>Name</CardTitle>
            <CardDescription>Shown in the sidebar and on your activity.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <FieldRow control={form.control} name="name" label="Name" className="max-w-md">
              {(f) => <Input {...f} autoComplete="name" />}
            </FieldRow>
            <FormError message={error} />
          </CardContent>
          <CardFooter><Button type="submit" variant="outline" className="bg-card" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></CardFooter>
        </form>
      </Card>
    </Form>
  );
}
