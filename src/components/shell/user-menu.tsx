"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import type { SessionUser } from "@/lib/guard-core";
import { cn } from "@/lib/utils";
import { TruncatedText } from "@/components/truncated-text";
import { initials } from "@/features/jobs/calendar/events";

/** Sidebar footer: the signed-in person as one row that opens their Profile, and Sign out under it. */
export function UserMenu({ user }: { user: SessionUser }) {
  const router = useRouter();
  const onProfile = usePathname() === "/profile";
  async function signOut() {
    await authClient.signOut();
    router.replace("/sign-in");
  }
  return (
    <div className="flex flex-col gap-1 border-t pt-3">
      <Link href="/profile" aria-current={onProfile ? "page" : undefined}
        className={cn("group flex items-center gap-2 rounded-(--radius-control) px-2 py-1.5 transition-colors hover:bg-accent",
          "focus-visible:outline-2 focus-visible:outline-ring", onProfile && "bg-accent")}>
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
          {initials(user.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="sr-only">Profile: </span>
          <TruncatedText text={user.name} className="font-medium" />
          <TruncatedText text={user.email} className="text-xs text-subtle-foreground" />
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </Link>
      <Button variant="ghost" size="sm" className="justify-start text-muted-foreground" onClick={signOut}>
        <LogOut aria-hidden />Sign out
      </Button>
    </div>
  );
}
