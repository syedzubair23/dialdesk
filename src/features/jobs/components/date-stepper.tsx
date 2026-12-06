"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/date-picker";
import { addDays } from "@/lib/dates";
import { shortDate } from "../slip";

type Props = { date: string; today: string; view?: "day" | "week" };

/** Previous / next day (or week), a date picker, and a way back to today. */
export function DateStepper({ date, today, view = "day" }: Props) {
  const router = useRouter();
  const week = view === "week";
  const step = week ? 7 : 1;
  const unit = week ? "week" : "day";
  const href = (d: string) => `/admin/schedule?${week ? "view=week&" : ""}date=${d}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" size="icon" className="bg-card size-10 md:size-8"><Link href={href(addDays(date, -step))} aria-label={`Previous ${unit}`}><ChevronLeft /></Link></Button>
      <DatePicker aria-label="Day" value={date} className="w-44" onChange={(d) => router.push(href(d))} />
      <Button asChild variant="outline" size="icon" className="bg-card size-10 md:size-8"><Link href={href(addDays(date, step))} aria-label={`Next ${unit}`}><ChevronRight /></Link></Button>
      {date !== today && <Button asChild variant="outline" className="bg-card"><Link href={href(today)}>Today</Link></Button>}
      <span className="text-muted-foreground">{week ? `Week of ${shortDate(date)}` : `${date === today ? "Today, " : ""}${shortDate(date)}`}</span>
    </div>
  );
}
