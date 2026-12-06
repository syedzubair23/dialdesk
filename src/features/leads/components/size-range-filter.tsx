"use client";

import config from "@config";
import { inline } from "@/lib/labels";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { SIZE_PRESETS, SIZE_STOPS, formatSizeRange, sizeRangeLabel, parseSize, type SizeRange } from "../filters";

const LAST = SIZE_STOPS.length; // one past the last stop means "no upper limit"
// Slider position ↔ size. Positions sit on SIZE_STOPS; a typed value between stops snaps the thumb to the stop below.
const toPos = (size: number | null, fallback: number) =>
  size == null ? fallback : Math.max(0, SIZE_STOPS.findLastIndex((s) => s <= size));
const toSize = (pos: number) => (pos >= LAST ? null : SIZE_STOPS[pos]);
const num = (v: string) => (v.trim() === "" ? null : Number(v));

type Props = { value?: string; onApply: (size: string | undefined) => void };

/**
 * Size: quick presets, a two-handle slider over skewed stops, and exact number boxes.
 * Keys are stopped from reaching the menu so typing and arrow keys work inside it.
 */
export function SizeRangeFilter({ value, onApply }: Props) {
  const initial = parseSize(value) ?? { min: null, max: null };
  const [range, setRange] = useState<SizeRange>(initial);
  const valid = range.min == null || range.max == null || range.min <= range.max;
  const empty = range.min == null && range.max == null;

  return (
    <div className="flex w-72 flex-col gap-3 p-3" onKeyDown={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common sizes">
        {SIZE_PRESETS.map(([label, size]) => (
          <Button key={size} type="button" size="xs" variant={formatSizeRange(range) === size ? "default" : "outline"}
            onClick={() => setRange(parseSize(size)!)}>{label}</Button>
        ))}
      </div>
      <Slider min={0} max={LAST} step={1} minStepsBetweenThumbs={0} aria-label={`${config.size.label} range`}
        value={[toPos(range.min, 0), range.max == null ? LAST : toPos(range.max, LAST)]}
        onValueChange={([a, b]) => setRange({ min: a === 0 ? null : toSize(a), max: toSize(b) })} />
      <div className="flex items-center gap-2">
        <Input type="number" inputMode="decimal" min={0} placeholder="0" aria-label={`Minimum ${inline(config.size.label)}`}
          value={range.min ?? ""} onChange={(e) => setRange((r) => ({ ...r, min: num(e.target.value) }))} />
        <span className="text-muted-foreground">to</span>
        <Input type="number" inputMode="decimal" min={0} placeholder="No limit" aria-label={`Maximum ${inline(config.size.label)}`}
          value={range.max ?? ""} onChange={(e) => setRange((r) => ({ ...r, max: num(e.target.value) }))} />
        {config.size.unit && <span className="text-muted-foreground">{config.size.unit}</span>}
      </div>
      {!valid && <p className="text-sm text-destructive">The minimum is bigger than the maximum.</p>}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground tabular-nums">{empty ? "Any size" : sizeRangeLabel(range)}</p>
        <div className="flex gap-1.5">
          {value && <Button type="button" variant="ghost" size="sm" onClick={() => onApply(undefined)}>Clear</Button>}
          <Button type="button" size="sm" disabled={!valid} onClick={() => onApply(empty ? undefined : formatSizeRange(range))}>Apply</Button>
        </div>
      </div>
    </div>
  );
}
