import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/status-pill";
import { dueLabel, formatSize } from "@/lib/format";
import { localDate } from "@/lib/dates";
import { telHref } from "@/lib/phones";
import { cn } from "@/lib/utils";
import { PhoneText } from "@/features/privacy/components/phone-text";
import { CopyPhoneButton } from "@/features/privacy/components/copy-phone-button";
import { TruncatedText } from "@/components/truncated-text";
import { SnoozeMenu } from "@/features/plans/components/snooze-menu";
import type { FollowUpItem } from "../types";
import { ReasonBadge } from "./reason-badge";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Call backs carry a time; service reasons carry a plain date. */
function dueText(item: FollowUpItem, now: Date): { text: string; overdue: boolean } {
  if (item.reason === "call_back") return dueLabel(item.due, now);
  const today = localDate(now);
  const short = `${Number(item.due.slice(8, 10))} ${MONTHS[Number(item.due.slice(5, 7)) - 1]}`;
  if (item.due < today) return { text: `Overdue since ${short}`, overdue: true };
  return { text: item.due === today ? "Due today" : `Due ${short}`, overdue: false };
}

export function FollowUpRow({ item, now, snoozeOptions }: { item: FollowUpItem; now: Date; snoozeOptions: number[] }) {
  const { lead } = item;
  const due = dueText(item, now);
  const phone = lead.phones[0];
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-muted">
      <Link href={`/leads/${lead.id}`} className="flex min-w-0 flex-1 flex-col gap-0.5">
        <TruncatedText text={lead.name ?? "Name not on record"} className="font-medium" />
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <StatusPill status={lead.status} />
          <ReasonBadge reason={item.reason} />
          {[lead.region, formatSize(lead.size)].filter(Boolean).join(" · ")}
        </span>
      </Link>
      <span className={cn("text-xs tabular-nums", due.overdue ? "font-medium text-destructive" : "text-muted-foreground")}>{due.text}</span>
      {item.reason !== "call_back" && item.planVersion !== null && (
        <SnoozeMenu leadId={lead.id} planVersion={item.planVersion} today={localDate(now)} options={snoozeOptions} />
      )}
      {phone && (
        <span className="flex items-center gap-1">
          <Button asChild variant="outline" className="bg-card tabular-nums">
            <a href={telHref(phone)} aria-label={`Call ${phone}`}><PhoneText value={phone} /></a>
          </Button>
          <CopyPhoneButton value={phone} />
        </span>
      )}
    </li>
  );
}
