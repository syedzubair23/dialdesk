"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { loadNotifications, readAllNotifications, readNotification } from "../actions";
import type { NotificationItem } from "../queries";
import { NotificationList } from "./notification-list";

type Props = { unread: number; variant: "popover" | "sheet" };

/** The bell: the layout's unread count on the button, the list fetched when it opens. */
export function NotificationBell({ unread, variant }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  // Only the newest request may write the list, so a slow older response can't overwrite it.
  const load = () => {
    const mine = ++latest.current;
    setItems(null); setFailed(false);
    const settle = (list: NotificationItem[] | null) => {
      if (mine !== latest.current) return;
      if (list) setItems(list); else setFailed(true);
    };
    loadNotifications().then(settle, () => settle(null));
  };
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) load();
  };
  const pick = async (item: NotificationItem) => {
    setOpen(false);
    if (item.href) router.push(item.href);
    try { await readNotification(item.id); } catch { /* the row stays unread; navigation already happened */ }
    router.refresh();
  };
  const markAll = async () => {
    setItems((list) => list && list.map((i) => ({ ...i, read: true })));
    await readAllNotifications();
    router.refresh();
  };

  const label = ["Notifications", ...(unread > 0 ? [`${unread} unread`] : [])].join(", ");
  // The ring keeps the count clear of the icon.
  const badge = "absolute min-w-4 rounded-full bg-primary px-1 text-center text-[0.625rem] leading-4 text-primary-foreground ring-2 ring-background";
  const trigger = (
    <Button variant="ghost" size="icon" className={cn("relative", variant === "sheet" && "size-[40px] md:size-8")} aria-label={label} title={label}>
      <Bell aria-hidden />
      {unread > 0 && <span aria-hidden className={`${badge} -top-1 -right-1`}>{unread > 99 ? "99+" : unread}</span>}
    </Button>
  );
  const list = <NotificationList items={items} failed={failed} onRetry={load} onPick={pick} onMarkAll={markAll} inSheet={variant === "sheet"} />;

  if (variant === "sheet") {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="right" className="gap-0">
          <SheetTitle className="sr-only">Notifications</SheetTitle>
          <SheetDescription className="sr-only">Your recent notifications</SheetDescription>
          {list}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">{list}</PopoverContent>
    </Popover>
  );
}
