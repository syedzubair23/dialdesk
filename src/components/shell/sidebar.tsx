import { Suspense } from "react";
import { Logo } from "@/components/logo-mark";
import type { SessionUser } from "@/lib/guard";
import { itemsFor } from "./nav-items";
import { NavLink } from "./nav-link";
import { UserMenu } from "./user-menu";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { HidePhonesToggle } from "@/features/privacy/components/hide-phones-toggle";

type Props = { user: SessionUser; followUps: number; hidePhones: boolean; unread: number };

export function Sidebar({ user, followUps, hidePhones, unread }: Props) {
  const items = itemsFor(user.role);
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-sidebar p-3 md:flex">
      <div className="flex items-center justify-between px-2 pb-4">
        <Logo />
        <NotificationBell unread={unread} variant="popover" />
      </div>
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        <Suspense>
          {items.filter((i) => !i.admin).map((i) => (
            <NavLink key={i.href} href={i.href} count={i.badge ? followUps : undefined} />
          ))}
          {user.role === "admin" && <p className="mt-4 px-2 pb-1 text-xs text-subtle-foreground">Admin</p>}
          {items.filter((i) => i.admin).map((i) => <NavLink key={i.href} href={i.href} />)}
        </Suspense>
      </nav>
      <div className="mt-auto flex flex-col gap-2">
        <HidePhonesToggle initial={hidePhones} />
        <UserMenu user={user} />
      </div>
    </aside>
  );
}
