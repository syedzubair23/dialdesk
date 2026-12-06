import { SERVICE } from "@/lib/labels";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { FollowUpItem } from "../types";
import { FollowUpRow } from "./follow-up-row";

export function FollowUpList({ items, now, snoozeOptions, empty = true }: { items: FollowUpItem[]; now: Date; snoozeOptions: number[]; empty?: boolean }) {
  if (!items.length) {
    if (!empty) return null;
    return (
      <Card>
        <CardHeader>
          <CardTitle>Nothing due</CardTitle>
          <CardDescription>{`Call-backs and ${SERVICE} reminders show up here on their day.`}</CardDescription>
        </CardHeader>
      </Card>
    );
  }
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <ul className="divide-y">{items.map((i) => <FollowUpRow key={i.lead.id} item={i} now={now} snoozeOptions={snoozeOptions} />)}</ul>
    </Card>
  );
}
