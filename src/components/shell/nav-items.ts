import { CalendarClock, CalendarDays, HardHat, List, PhoneCall, BarChart3, Users, Database, Settings, Upload, Wallet } from "lucide-react";

export type NavItem = { href: string; label: string; icon: typeof PhoneCall; admin?: boolean; badge?: "followUps" };

export const NAV_ITEMS: NavItem[] = [
  { href: "/next", label: "Next lead", icon: PhoneCall },
  { href: "/follow-ups", label: "Follow-ups", icon: CalendarClock, badge: "followUps" },
  { href: "/admin/schedule", label: "Schedule", icon: CalendarDays, admin: true },
  { href: "/admin/workers", label: "Workers", icon: HardHat, admin: true },
  { href: "/admin/money", label: "Money", icon: Wallet, admin: true },
  { href: "/leads", label: "My leads", icon: List },
  { href: "/leads?scope=all", label: "All leads", icon: Database, admin: true },
  { href: "/admin/callers", label: "Callers", icon: Users, admin: true },
  { href: "/admin/numbers", label: "Numbers", icon: BarChart3, admin: true },
  { href: "/admin/import", label: "Import", icon: Upload, admin: true },
  { href: "/admin/settings", label: "Settings", icon: Settings, admin: true },
];

export function itemsFor(role: "admin" | "caller") {
  return NAV_ITEMS.filter((i) => !i.admin || role === "admin");
}
