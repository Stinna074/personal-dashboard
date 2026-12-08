import { Bell } from "lucide-react";
import { getReminderSettings } from "@/lib/reminders";
import { Card, PageHeader } from "@/components/ui";
import { ReminderSettingsForm } from "@/components/settings/reminder-settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getReminderSettings();
  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader title="Settings" subtitle="More settings follow later. For now: reminders and phone notifications." />
      <Card
        className="max-w-3xl"
        title={
          <>
            <Bell size={14} /> Reminders
          </>
        }
        subtitle="They show on Today after their time. With phone notifications on, each one is also sent once to your phone."
      >
        <ReminderSettingsForm initial={settings} />
      </Card>
    </div>
  );
}
