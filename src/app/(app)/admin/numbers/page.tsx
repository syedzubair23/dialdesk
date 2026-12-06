import { requireAdminPage } from "@/lib/guard";
import { numbers } from "@/features/numbers/queries";
import { CallsByCaller } from "@/features/numbers/components/calls-by-caller";
import { CallActivityCharts } from "@/features/numbers/components/call-activity-charts";
import { StatTiles } from "@/features/numbers/components/stat-tiles";

export default async function NumbersPage() {
  await requireAdminPage();
  const n = await numbers();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <h1 className="text-xl font-semibold tracking-tight">Numbers</h1>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Leads by status</h2>
        <StatTiles byStatus={n.byStatus} />
      </section>
      <CallActivityCharts recentCalls={n.recentCalls} outcomesToday={n.outcomesToday} />
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Calls by caller today</h2>
        <CallsByCaller rows={n.callsToday} />
      </section>
    </div>
  );
}
