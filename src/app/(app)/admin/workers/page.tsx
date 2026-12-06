import { requireAdminPage } from "@/lib/guard";
import { listSlots } from "@/features/settings/queries";
import { listWorkers } from "@/features/workers/queries";
import { RegionFilter } from "@/features/workers/components/region-filter";
import { REGIONS } from "@/lib/regions";
import { WorkersTable } from "@/features/workers/components/workers-table";
import { WorkerEdit } from "@/features/workers/components/worker-edit";

export default async function WorkersPage({ searchParams }: { searchParams: Promise<{ region?: string | string[] }> }) {
  await requireAdminPage();
  const raw = (await searchParams).region;
  const region = REGIONS.find((d) => d === raw);
  const [workers, slots] = await Promise.all([listWorkers({ region }), listSlots()]);
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Workers</h1>
        <WorkerEdit slots={slots} primary />
      </div>
      <RegionFilter value={region} />
      <WorkersTable workers={workers} slots={slots} filtered={region !== undefined} />
    </div>
  );
}
