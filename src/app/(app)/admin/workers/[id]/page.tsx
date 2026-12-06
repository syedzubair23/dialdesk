import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/guard";
import { addDays, localDate } from "@/lib/dates";
import { daysWorked, jobsForWorker } from "@/features/jobs/reads";
import { listSlots } from "@/features/settings/queries";
import { getWorker } from "@/features/workers/queries";
import { WorkerEdit } from "@/features/workers/components/worker-edit";
import { workerHoldings } from "@/features/money/queries";
import { WorkerMoney } from "@/features/workers/components/worker-money";
import { WorkerJobs } from "@/features/workers/components/worker-jobs";
import { WorkerSummary } from "@/features/workers/components/worker-summary";
import { WorkerToggle } from "@/features/workers/components/worker-toggle";

export default async function WorkerPage({ params }: PageProps<"/admin/workers/[id]">) {
  await requireAdminPage();
  const id = Number((await params).id);
  const worker = Number.isInteger(id) && id > 0 ? await getWorker(id) : null;
  if (!worker) notFound();
  const today = localDate(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const nextMonth = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1)).toISOString().slice(0, 10);
  const [slots, { upcoming, past }, days, holdings] = await Promise.all([
    listSlots(), jobsForWorker(id, today), daysWorked(id, monthStart, addDays(nextMonth, -1)), workerHoldings(),
  ]);
  const holding = holdings.find((h) => h.workerId === id);
  const monthLabel = new Date(`${monthStart}T00:00:00Z`).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Link href="/admin/workers" className="w-fit text-muted-foreground hover:text-foreground">← Workers</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">{worker.name}</h1>
        <div className="flex gap-2">
          <WorkerEdit slots={slots} worker={worker} />
          <WorkerToggle worker={worker} upcoming={upcoming.length} />
        </div>
      </div>
      <WorkerSummary worker={worker} slots={slots} daysWorked={days} monthLabel={monthLabel} />
      {holding && <WorkerMoney holding={holding} workerName={worker.name} today={today} />}
      <WorkerJobs title="Upcoming jobs" jobs={upcoming} slots={slots} empty="No upcoming jobs." />
      <WorkerJobs title="Past jobs" jobs={past} slots={slots} empty="No finished jobs yet." />
    </div>
  );
}
