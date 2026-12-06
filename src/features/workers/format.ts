const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Monday first, Sunday last. */
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Weekdays (0 = Sunday) as "Mon–Sat" for runs of three or more, otherwise "Mon, Wed, Fri". */
export function weekdayRanges(weekdays: number[]): string {
  const set = new Set(weekdays);
  const days = ORDER.filter((d) => set.has(d));
  const parts: string[] = [];
  for (let i = 0; i < days.length; ) {
    let j = i;
    while (j + 1 < days.length && ORDER.indexOf(days[j + 1]) === ORDER.indexOf(days[j]) + 1) j++;
    if (j - i >= 2) parts.push(`${DAYS[days[i]]}–${DAYS[days[j]]}`);
    else for (let k = i; k <= j; k++) parts.push(DAYS[days[k]]);
    i = j + 1;
  }
  return parts.join(", ");
}

/** "Mon–Sat · Morning, Afternoon", or "No slots set". */
export function formatWorks(worked: { weekday: number; slotId: number }[], slots: { id: number; label: string }[]): string {
  if (worked.length === 0) return "No slots set";
  const used = slots.filter((s) => worked.some((w) => w.slotId === s.id)).map((s) => s.label);
  const days = weekdayRanges(worked.map((w) => w.weekday));
  return used.length ? `${days} · ${used.join(", ")}` : days;
}
