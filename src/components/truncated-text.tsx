"use client";

import { useRef, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * One line, cut with an ellipsis when it doesn't fit. The full text shows in a tooltip on hover
 * or keyboard focus, but only when it is actually cut off (measured when the tooltip would open).
 */
export function TruncatedText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const isCut = () => Boolean(ref.current && ref.current.scrollWidth > ref.current.clientWidth);
  return (
    <Tooltip open={open} onOpenChange={(next) => setOpen(next && isCut())}>
      <TooltipTrigger asChild>
        <span ref={ref} className={cn("block truncate", className)}>{text}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-80 text-pretty break-words">{text}</TooltipContent>
    </Tooltip>
  );
}
