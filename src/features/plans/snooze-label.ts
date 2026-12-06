/** 7 reads "1 week" and 30 "1 month"; anything else is spelled in days. */
export function snoozeLabel(days: number): string {
  if (days === 7) return "1 week";
  if (days === 30) return "1 month";
  return days === 1 ? "1 day" : `${days} days`;
}
