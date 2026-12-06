"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";
import type { SessionUser } from "@/lib/guard-core";
import { NAV_ITEMS } from "./nav-items";

/** Admin pages come from the same list as the sidebar, so the phone menu never misses one. */
const ADMIN_PAGES = NAV_ITEMS.filter((i) => i.admin);

/** Phone-width account menu (shadcn DropdownMenu); admin pages live here on phones (the bottom bar holds the calling screens). */
export function UserMenuSheet({ user }: { user: SessionUser }) {
  const router = useRouter();
  const signOut = async () => { await authClient.signOut(); router.replace("/sign-in"); };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost">{user.name.split(" ")[0]}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col">
          <span className="truncate">{user.name}</span>
          <span className="truncate text-xs font-normal text-subtle-foreground">{user.email}</span>
        </DropdownMenuLabel>
        {user.role === "admin" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-normal text-subtle-foreground">Admin</DropdownMenuLabel>
            {ADMIN_PAGES.map((page) => (
              <DropdownMenuItem key={page.href} asChild>
                <Link href={page.href}><page.icon aria-hidden />{page.label}</Link>
              </DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/profile"><UserRound aria-hidden />Profile</Link></DropdownMenuItem>
        <DropdownMenuItem onSelect={signOut}><LogOut aria-hidden />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
