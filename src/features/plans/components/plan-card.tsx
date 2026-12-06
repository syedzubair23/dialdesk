"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Plan } from "../queries";
import { PlanDialog } from "./plan-dialog";
import { PlanFacts } from "./plan-facts";
import { StopPlanDialog } from "./stop-plan-dialog";

type Props = { leadId: number; leadVersion: number; plan: Plan | null; dnc: boolean; defaultInterval: number; today: string };

/** The lead page's repeat-service plan: facts plus Edit / Stop service / Start again. */
export function PlanCard({ leadId, leadVersion, plan, dnc, defaultInterval, today }: Props) {
  const [dialog, setDialog] = useState<"plan" | "stop" | null>(null);
  const close = (open: boolean) => { if (!open) setDialog(null); };
  if (dnc) {
    return <Card><CardHeader><CardTitle>Repeat plan</CardTitle><CardDescription>Do not call — no plan</CardDescription></CardHeader></Card>;
  }
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Repeat plan</CardTitle>
        <div className="flex gap-2">
          {!plan && <Button variant="outline" className="bg-card" onClick={() => setDialog("plan")}>Start a repeat plan</Button>}
          {plan?.active && <Button variant="outline" className="bg-card" onClick={() => setDialog("plan")}>Edit</Button>}
          {plan?.active && <Button variant="outline" className="bg-card text-destructive" onClick={() => setDialog("stop")}>Stop service</Button>}
          {plan && !plan.active && <Button variant="outline" className="bg-card" onClick={() => setDialog("plan")}>Start again</Button>}
        </div>
      </CardHeader>
      <CardContent>
        {plan ? <PlanFacts plan={plan} today={today} /> : <p className="text-muted-foreground">No repeat plan yet.</p>}
      </CardContent>
      {dialog === "plan" && (
        <PlanDialog open onOpenChange={close} leadId={leadId} leadVersion={leadVersion} plan={plan} defaultInterval={defaultInterval} today={today} />
      )}
      {dialog === "stop" && plan && <StopPlanDialog open onOpenChange={close} leadId={leadId} planVersion={plan.version} />}
    </Card>
  );
}
