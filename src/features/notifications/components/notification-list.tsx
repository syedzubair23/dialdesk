"use client";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "cn";
import type { NotificationItem } from "../queries";
import { relativeTime } from "../relative-time";

type Props = {
  items: NotificationItem[] | null; failed: boolean; onRetry: () => void; onPick: (item: NotificationItem) => void; onMarkAll: () => void; inSheet?: boolean;
};

/** The bell's contents, newest first. */
export function NotificationList({ items, failed, onRetry, onPick, onMarkAll, inSheet = false }: Props) {
  const now = new Date();
  const anyUnread = items?.some((i) => !i.read) ?? false;
  return (
    <div className="flex min-h-0 flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b px-3 py-2", inSheet && "pr-12")}>
        <h2 className="text-sm font-medium">Notifications</h2>
        <Button variant="ghost" size="sm" className={cn(inSheet && "h-[40px]")} onClick={onMarkAll} disabled={!anyUnread}>Mark all read</Button>
      </div>
      {failed ? (
        <div className="flex flex-col items-start gap-2 px-3 py-6 text-sm">
          <p className="text-muted-foreground">Couldn&apos;t load notifications</p>
          <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
        </div>
      ) : items === null ? (
        <p className="px-3 py-6 text-sm text-muted-foreground">Loading</p>
      ) : items.length === 0 ? (
        <p className="px-3 py-6 text-sm text-muted-foreground">Nothing new</p>
      ) : (
        <ScrollArea className="min-h-0 max-h-96"><ul>
          {items.map((item) => (
            <li key={item.id} className="border-b last:border-b-0">
              <button type="button" onClick={() => onPick(item)}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.read ? "bg-transparent" : "bg-primary")} />
                <span className="min-w-0 flex-1">
                  {!item.read && <span className="sr-only">Unread: </span>}
                  <span className={cn("block text-sm", !item.read && "font-medium")}>{item.title}</span>
                  <span className="block text-xs text-subtle-foreground">{relativeTime(item.createdAt, now)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul></ScrollArea>
      )}
    </div>
  );
}
