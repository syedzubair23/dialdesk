"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { HIDE_PHONES_COOKIE } from "../phone-privacy";

/** Masks every phone number in the app at once, for screen sharing. Remembered on this device. */
export function HidePhonesToggle({ initial, compact }: { initial: boolean; compact?: boolean }) {
  const [hidden, setHidden] = useState(initial);
  const Icon = hidden ? EyeOff : Eye;
  const label = hidden ? "Show phone numbers" : "Hide phone numbers";

  function toggle() {
    const next = !hidden;
    document.cookie = `${HIDE_PHONES_COOKIE}=${next ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
    if (next) document.documentElement.dataset.phones = "hidden";
    else delete document.documentElement.dataset.phones;
    setHidden(next);
  }

  return (
    <Button variant="ghost" size={compact ? "icon" : "default"} aria-pressed={hidden} onClick={toggle}
      aria-label={compact ? label : undefined} title={compact ? label : undefined}
      className={cn(compact && "size-[40px] md:size-8", !compact && "h-8 w-full justify-start px-2 font-normal text-muted-foreground hover:text-foreground md:h-8",
        hidden && "text-foreground")}>
      <Icon className="size-4" aria-hidden />
      {!compact && label}
    </Button>
  );
}
