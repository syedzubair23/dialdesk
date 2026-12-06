import type { ReactNode } from "react";

/** The line a select, dropdown or popover list shows when it has nothing to offer, so it never opens blank. */
export function MenuEmpty({ children }: { children: ReactNode }) {
  return <p className="px-2 py-1.5 text-sm text-muted-foreground">{children}</p>;
}
