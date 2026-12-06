import Link from "next/link";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Day | Week. The Week tab shows from 768px up; phones only get the day view. */
export function ScheduleTabs({ view, date }: { view: "day" | "week"; date: string }) {
  return (
    <Tabs value={view}>
      <TabsList aria-label="Schedule view">
        <TabsTrigger value="day" asChild><Link href={`/admin/schedule?date=${date}`}>Day</Link></TabsTrigger>
        <TabsTrigger value="week" asChild className="hidden md:inline-flex"><Link href={`/admin/schedule?view=week&date=${date}`}>Week</Link></TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
