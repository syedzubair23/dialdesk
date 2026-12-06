"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = { value: string; size?: "sm" | "md"; className?: string };

/**
 * Copies the real number even while "Hide phone numbers" is on, so a caller can dial from a
 * softphone or WhatsApp Web mid-screen-share. The toast never repeats the number.
 */
export function CopyPhoneButton({ value, size = "md", className }: Props) {
  const [copied, setCopied] = useState(false);
  const reset = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(reset.current);
      reset.current = setTimeout(() => setCopied(false), 1500);
      toast.success("Phone number copied");
    } catch {
      toast.error("Couldn't copy. Your browser blocked clipboard access.");
    }
  }

  const Icon = copied ? Check : Copy;
  return (
    <Button type="button" variant={size === "sm" ? "ghost" : "outline"} onClick={copy}
      size={size === "sm" ? "icon-xs" : "icon"} aria-label="Copy phone number" title="Copy phone number"
      className={cn(size === "md" && "size-10 bg-card md:size-8", className)}>
      <Icon aria-hidden />
    </Button>
  );
}
