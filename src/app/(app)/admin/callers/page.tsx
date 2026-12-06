import { requireAdminPage } from "@/lib/guard";
import { listCallers } from "@/features/callers/queries";
import { CallersTable } from "@/features/callers/components/callers-table";
import { InviteForm } from "@/features/callers/components/invite-form";

export default async function CallersPage() {
  const admin = await requireAdminPage();
  const callers = await listCallers();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Callers</h1>
      <InviteForm />
      <CallersTable callers={callers} selfId={admin.id} />
    </div>
  );
}
