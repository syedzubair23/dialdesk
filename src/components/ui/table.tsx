"use client"

import * as React from "react"
import { cn } from "cn"
import { ScrollArea } from "@/components/ui/scroll-area"

/**
 * Scrolls inside shadcn ScrollArea so scrollbars match the design system. Sideways only by
 * default; pass `scrollbars="both"` for a fixed-height table with a sticky header.
 */
function Table({ className, containerProps, viewportProps, scrollbars = "horizontal", verticalBarClassName, ...props }: React.ComponentProps<"table"> & {
  containerProps?: Omit<React.ComponentProps<"div">, "dir">
  viewportProps?: React.ComponentProps<typeof ScrollArea>["viewportProps"]
  scrollbars?: "horizontal" | "both"
  verticalBarClassName?: string
}) {
  const { className: containerClassName, ...container } = containerProps ?? {}
  return (
    <ScrollArea
      data-slot="table-container"
      className={cn("relative w-full", containerClassName)}
      scrollbars={scrollbars}
      viewportProps={viewportProps}
      verticalBarClassName={verticalBarClassName}
      {...container}
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </ScrollArea>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
