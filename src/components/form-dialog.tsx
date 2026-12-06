"use client";
import type { FormEvent, ReactNode } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const SIZE = { sm: "sm:max-w-sm", md: "sm:max-w-md", lg: "sm:max-w-lg" } as const;

type Props = {
  open: boolean; onOpenChange: (open: boolean) => void;
  title: string; description: string;
  /** Body; scrolls when taller than the viewport. */
  children: ReactNode;
  /** Action buttons (Cancel plus the primary or destructive one). */
  footer: ReactNode;
  /** When given, body and footer sit inside a form so a submit button works. */
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  size?: keyof typeof SIZE;
};

/** The one shape for modals with fields: header on top, scrolling body, footer pinned at the bottom. */
export function FormDialog({ open, onOpenChange, title, description, children, footer, onSubmit, size = "md" }: Props) {
  const inner = (
    <>
      <ScrollArea className="flex min-h-0 flex-1 flex-col overflow-hidden" viewportProps={{ className: "min-h-0 flex-1" }}>
        <div className="flex flex-col gap-4 p-4 pt-2">{children}</div>
      </ScrollArea>
      <DialogFooter className="mx-0 mb-0 shrink-0 p-4 [&>button]:min-h-10 md:[&>button]:min-h-8">{footer}</DialogFooter>
    </>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 ${SIZE[size]}`}>
        <DialogHeader className="p-4 pb-2">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {onSubmit
          ? <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">{inner}</form>
          : <div className="flex min-h-0 flex-1 flex-col">{inner}</div>}
      </DialogContent>
    </Dialog>
  );
}
