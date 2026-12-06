import { Suspense } from "react";
import { NAV_ITEMS } from "./nav-items";
import { NavLink } from "./nav-link";

/** Bottom bar under 768px: the three calling screens. Admin pages live in the user menu. */
export function MobileNav({ followUps }: { followUps: number }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card px-2 pb-[env(safe-area-inset-bottom)] md:hidden">
      <Suspense>
        {NAV_ITEMS.filter((i) => !i.admin).map((i) => (
          <NavLink key={i.href} href={i.href} compact count={i.badge ? followUps : undefined} />
        ))}
      </Suspense>
    </nav>
  );
}
