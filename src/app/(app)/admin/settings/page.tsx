import { requireAdminPage } from "@/lib/guard";
import { getSettings, listSlots } from "@/features/settings/queries";
import { CalendarHoursForm } from "@/features/settings/components/calendar-hours-form";
import { CancelReasons } from "@/features/settings/components/cancel-reasons";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { SlotsTable } from "@/features/settings/components/slots-table";
import { SnoozeOptions } from "@/features/settings/components/snooze-options";

export default async function SettingsPage() {
  await requireAdminPage();
  const [settings, slots] = await Promise.all([getSettings(), listSlots({ includeInactive: true })]);
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Each section saves on its own.</p>
      </div>
      <SettingsForm defaultIntervalDays={settings.defaultIntervalDays} remindDaysBefore={settings.remindDaysBefore} />
      <SnoozeOptions options={settings.snoozeOptions} />
      <CalendarHoursForm dayStart={settings.dayStart} dayEnd={settings.dayEnd} defaultDurationMinutes={settings.defaultDurationMinutes} />
      <SlotsTable slots={slots} />
      <CancelReasons reasons={settings.cancelReasons} />
    </div>
  );
}
