import type { ReactNode } from "react";

/** Week view: the board from 768px up, the day view below it (CSS only, no sniffing). Day view: just the day. */
export function ScheduleViews({ view, day, week }: { view: "day" | "week"; day: ReactNode; week: ReactNode }) {
  if (view === "day") return <>{day}</>;
  return (
    <>
      <div className="hidden md:block">{week}</div>
      <div className="md:hidden">{day}</div>
    </>
  );
}
