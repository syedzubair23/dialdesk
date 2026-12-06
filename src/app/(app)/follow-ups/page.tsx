import { requireUser } from "@/lib/guard";
import Link from "next/link";
import { localDate } from "@/lib/dates";
import { jobCounts } from "@/features/jobs/reads";
import { AutoRefresh } from "@/components/auto-refresh";
import { dueItems } from "@/features/follow-ups/queries";
import { getSettings } from "@/features/settings/queries";
import { FollowUpList } from "@/features/follow-ups/components/follow-up-list";

export default async function FollowUpsPage() {
  const user = await requireUser();
  const now = new Date();
  const { mine, unowned } = await dueItems(user, now);
  const { snoozeOptions } = await getSettings();
  const counts = user.role === "admin" ? await jobCounts(localDate(now)) : null;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Follow-ups</h1>
        <p className="text-muted-foreground">Due today and overdue, oldest first.</p>
        {counts && (
          <p className="mt-1 flex gap-4">
            <Link href="/admin/schedule" className="underline-offset-4 hover:underline">Today&apos;s jobs ({counts.today})</Link>
            {counts.needsConfirming > 0 && (
              <Link href="/admin/schedule" className="underline-offset-4 hover:underline">Needs confirming ({counts.needsConfirming})</Link>
            )}
          </p>
        )}
      </div>
      <FollowUpList items={mine} now={now} snoozeOptions={snoozeOptions} />
      {unowned.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Unowned</h2>
          <FollowUpList items={unowned} now={now} snoozeOptions={snoozeOptions} empty={false} />
        </section>
      )}
      <AutoRefresh />
    </div>
  );
}
