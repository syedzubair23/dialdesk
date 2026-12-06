import { requireUser } from "@/lib/guard";
import { MobileHeader } from "@/components/shell/mobile-header";
import { MobileNav } from "@/components/shell/mobile-nav";
import { Sidebar } from "@/components/shell/sidebar";
import { cookies } from "next/headers";
import { after } from "next/server";
import { logError } from "@/lib/redact";
import { sweepIfDue } from "@/features/notifications/sweep";
import { sweepClient } from "@/features/notifications/sweep-client";
import { dueCount } from "@/features/follow-ups/queries";
import { unreadCount } from "@/features/notifications/queries";
import { HIDE_PHONES_COOKIE, phonesHidden } from "@/features/privacy/phone-privacy";
import { receiptsEnabled } from "@/features/money/receipts/config";
import { ReceiptsProvider } from "@/features/money/receipts/receipts-context";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  // The daily notification sweep runs after this response, on the first admin visit past the chosen hour (no cron needed).
  if (user.role === "admin") after(() => sweepIfDue(sweepClient()).catch((e) => logError("sweepIfDue", e)));
  const [followUps, unread] = await Promise.all([dueCount(user), unreadCount(user.id)]);
  const hidePhones = phonesHidden((await cookies()).get(HIDE_PHONES_COOKIE));
  return (
    <div className="flex min-h-dvh has-[[data-viewport-list]]:h-[max(28rem,100dvh)]">
      <Sidebar user={user} followUps={followUps} hidePhones={hidePhones} unread={unread} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader user={user} hidePhones={hidePhones} unread={unread} />
        <main className="min-h-0 flex-1 px-4 py-6 pb-24 md:px-8 md:pb-8">
          <ReceiptsProvider enabled={user.role === "admin" && receiptsEnabled()}>{children}</ReceiptsProvider>
        </main>
      </div>
      <MobileNav followUps={followUps} />
    </div>
  );
}
