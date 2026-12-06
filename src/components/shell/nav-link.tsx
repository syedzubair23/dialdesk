"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";

type Props = { href: string; count?: number; compact?: boolean };

function isActive(href: string, path: string, scope: string | null) {
  const [base, query] = href.split("?");
  if (base !== path) return false;
  return query ? query === `scope=${scope}` : scope !== "all";
}

export function NavLink({ href, count, compact }: Props) {
  const item = NAV_ITEMS.find((i) => i.href === href)!;
  const active = isActive(item.href, usePathname(), useSearchParams().get("scope"));
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2 rounded-(--radius-control) text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        compact ? "h-12 flex-1 flex-col justify-center gap-0.5 text-[11px]" : "h-8 px-2",
        active && "bg-accent font-medium text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{item.label}</span>
      {!!count && <Badge className={cn("h-4 min-w-4 px-1 text-[11px]", !compact && "ml-auto")}>{count}</Badge>}
    </Link>
  );
}
