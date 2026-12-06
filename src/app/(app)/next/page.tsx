import { requireUser } from "@/lib/guard";
import { currentLease, hasClaimable } from "@/features/queue/queries";
import { CallCard } from "@/features/queue/components/call-card";
import { EmptyQueue } from "@/features/queue/components/empty-queue";
import { getSettings, listSlots } from "@/features/settings/queries";
import { OutcomeForm } from "@/features/calls/components/outcome-form";

import { QueueRegionPicker } from "@/features/queue/components/queue-region-picker";
import { parseQueueRegions } from "@/features/queue/filters";
import { phoneNotes } from "@/features/leads/phone-notes";

type Props = { searchParams: Promise<{ region?: string | string[] }> };

export default async function NextLeadPage({ searchParams }: Props) {
  const user = await requireUser();
  const regions = parseQueueRegions((await searchParams).region);
  const lead = await currentLease(user.id);
  const { dayStart, dayEnd, defaultDurationMinutes } = await getSettings();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Next lead</h1>
      <QueueRegionPicker regions={regions} />
      {lead ? (
        <CallCard lead={lead} phoneNotes={await phoneNotes(lead.id)} linkOthers={user.role === "admin"}>
          <OutcomeForm key={lead.id} leadId={lead.id} version={lead.version} claimNext regions={regions} slots={await listSlots()} times={{ dayStart, dayEnd, defaultDurationMinutes }} />
        </CallCard>
      ) : <EmptyQueue regions={regions} exhausted={!(await hasClaimable(undefined, regions))} />}
    </div>
  );
}
