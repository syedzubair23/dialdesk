import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/guard";
import { getLead } from "@/features/leads/queries";
import { CallCard } from "@/features/queue/components/call-card";
import { listSlots } from "@/features/settings/queries";
import { OutcomeForm } from "@/features/calls/components/outcome-form";
import { CallHistory } from "@/features/calls/components/call-history";
import { ReassignForm } from "@/features/leads/components/reassign-form";
import { listCallers } from "@/features/callers/queries";
import { LeadJobs } from "@/features/jobs/components/lead-jobs";
import { jobsForLead } from "@/features/jobs/reads";
import { localDate } from "@/lib/dates";
import { PlanCard } from "@/features/plans/components/plan-card";
import { getPlan } from "@/features/plans/queries";
import { getSettings } from "@/features/settings/queries";
import { LeadMoney } from "@/features/money/components/lead-money";
import { leadMoneyData } from "@/features/money/lead-data";
import { phoneNotes } from "@/features/leads/phone-notes";
import { EditLeadButton } from "@/features/leads/components/lead-form-buttons";

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const data = Number.isInteger(id) && id > 0 ? await getLead(user, id) : null;
  if (!data) notFound();
  const { lead, calls } = data;
  const isAdmin = user.role === "admin";
  const { balance, payments, workers } = await leadMoneyData(id, isAdmin);
  const money = isAdmin || balance.charged !== 0 || balance.paid !== 0
    ? <LeadMoney balance={balance} leadId={id} isAdmin={isAdmin} payments={payments} workers={isAdmin ? workers : []} today={localDate(new Date())} /> : undefined;
  const { dayStart, dayEnd, defaultDurationMinutes } = await getSettings();
  const times = { dayStart, dayEnd, defaultDurationMinutes };
  const canLog = !lead.dnc && (user.role === "admin" || lead.owner_id === user.id);
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <Link href="/leads" className="w-fit text-muted-foreground hover:text-foreground">← My leads</Link>
        {(isAdmin || lead.owner_id === user.id) && <EditLeadButton lead={lead} />}
      </div>
      <CallCard lead={lead} phoneNotes={await phoneNotes(lead.id)} linkOthers={user.role === "admin"}>
        {canLog && <OutcomeForm key={lead.version} leadId={lead.id} version={lead.version} slots={await listSlots()} times={times} />}
      </CallCard>
      {user.role === "admin" && (
        <ReassignForm key={lead.version} leadId={lead.id} version={lead.version} ownerId={lead.owner_id} callers={await listCallers()} />
      )}
      {(user.role === "admin" || lead.owner_id === user.id) && (
        <PlanCard leadId={lead.id} leadVersion={lead.version} plan={await getPlan(lead.id)} dnc={lead.dnc}
          defaultInterval={(await getSettings()).defaultIntervalDays} today={localDate(new Date())} />
      )}
      <LeadJobs leadId={lead.id} jobs={await jobsForLead(lead.id)} times={times} slots={await listSlots({ includeInactive: true })}
        workers={workers} isAdmin={isAdmin} today={localDate(new Date())} money={money} />
      <CallHistory calls={calls} now={new Date()} />
    </div>
  );
}
