import type { SessionUser } from "@/lib/guard";
import { Logo } from "@/components/logo-mark";
import { UserMenuSheet } from "./user-menu-sheet";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { HidePhonesToggle } from "@/features/privacy/components/hide-phones-toggle";

export function MobileHeader({ user, hidePhones, unread }: { user: SessionUser; hidePhones: boolean; unread: number }) {
  return (
    <header className="sticky top-0 z-10 flex h-12 items-center justify-between border-b bg-card px-4 md:hidden">
      <Logo />
      <div className="flex items-center gap-1">
        <NotificationBell unread={unread} variant="sheet" />
        <HidePhonesToggle initial={hidePhones} compact />
        <UserMenuSheet user={user} />
      </div>
    </header>
  );
}
