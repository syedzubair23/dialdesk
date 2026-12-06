import { requireAdminPage } from "@/lib/guard";
import { ImportForm } from "@/features/import/components/import-form";
import { ImportColumns } from "@/features/import/components/import-columns";

export default async function ImportPage() {
  await requireAdminPage();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Import leads</h1>
        <p className="text-muted-foreground">
          Upload a CSV or JSON file. Leads are matched by reference, then by first phone, so importing the same file twice changes nothing.
        </p>
      </div>
      <ImportForm />
      <ImportColumns />
    </div>
  );
}
