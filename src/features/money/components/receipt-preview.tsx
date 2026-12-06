"use client";
import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<"div">, "children"> & { file: File; onRemove: () => void };

/** A small thumbnail of the picked photo (a local object URL; nothing is uploaded until save) with a Remove button. */
export function ReceiptPreview({ file, onRemove, ...rest }: Props) {
  const img = useRef<HTMLImageElement>(null);
  // Layout effect: the src is set before the first paint, so the empty <img> never shows. Strict-mode safe (no state).
  useLayoutEffect(() => {
    const url = URL.createObjectURL(file);
    if (img.current) img.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div {...rest} className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, which next/image can't load */}
      <img ref={img} alt="Receipt photo preview" className="size-16 rounded-lg border bg-muted object-cover" />
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{file.name}</span>
      <Button type="button" variant="outline" className="bg-card" onClick={onRemove}>Remove</Button>
    </div>
  );
}
