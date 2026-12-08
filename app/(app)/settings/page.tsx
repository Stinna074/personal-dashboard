import { Bell, DatabaseBackup, PlugZap } from "lucide-react";
import { getReminderSettings } from "@/lib/reminders";
import { SECRET_KEYS, cfg, cfgSource, ensureConfig, mask, type ConfigKey } from "@/lib/config";
import { backupStatus } from "@/lib/backup";
import { formatDay } from "@/lib/dates";
import { Card, PageHeader } from "@/components/ui";
import { ReminderSettingsForm } from "@/components/settings/reminder-settings";
import { Connections, type GroupView } from "@/components/settings/connections";

export const dynamic = "force-dynamic";

type FieldDef = { key: ConfigKey; label: string; help?: string; placeholder?: string };
const GROUPS: { id: string; title: string; text: string; test?: GroupView["test"]; fields: FieldDef[] }[] = [
  {
    id: "you",
    title: "You",
    text: "Your name on Today, and the place for the weather.",
    fields: [
      { key: "USER_NAME", label: "Your name", placeholder: "Stijn" },
      { key: "WEATHER_PLACE", label: "Place", placeholder: "Hengelo" },
      { key: "WEATHER_LAT", label: "Latitude", placeholder: "52.2658", help: "Use a dot, e.g. 52.2658" },
      { key: "WEATHER_LON", label: "Longitude", placeholder: "6.7931" },
    ],
  },
  {
    id: "claude",
    title: "Claude (assistant, morning brief, weekly review)",
    text: "An API key from console.anthropic.com (Settings, API keys).",
    test: "claude",
    fields: [
      { key: "ANTHROPIC_API_KEY", label: "API key", placeholder: "sk-ant-…" },
      { key: "ANTHROPIC_MODEL", label: "Model", placeholder: "claude-opus-5-5", help: "Leave empty for the default" },
    ],
  },
  {
    id: "calendar",
    title: "Apple Calendar",
    text: "Your Apple ID and an app-specific password from account.apple.com (Sign-In and Security). Read only.",
    test: "calendar",
    fields: [
      { key: "ICLOUD_USERNAME", label: "Apple ID e-mail", placeholder: "you@icloud.com" },
      { key: "ICLOUD_APP_PASSWORD", label: "App-specific password", placeholder: "xxxx-xxxx-xxxx-xxxx" },
      { key: "ICLOUD_CALENDARS", label: "Only these calendars (optional)", placeholder: "Home, Work", help: "Comma-separated names" },
      { key: "CALENDAR_ICS_URLS", label: "Or public calendar links (optional)", placeholder: "webcal://…" },
    ],
  },
  {
    id: "health",
    title: "Apple Health",
    text: "The secret your iPhone sends along with the health data.",
    test: "health",
    fields: [{ key: "HEALTH_TOKEN", label: "Health token", help: "At least 16 characters" }],
  },
  {
    id: "finnhub",
    title: "Market headlines",
    text: "A free API key from finnhub.io, for the headlines on Trading.",
    test: "finnhub",
    fields: [{ key: "FINNHUB_API_KEY", label: "Finnhub key" }],
  },
];

export default async function SettingsPage() {
  await ensureConfig();
  const [settings, backup] = await Promise.all([getReminderSettings(), backupStatus()]);
  const groups: GroupView[] = GROUPS.map((g) => ({
    ...g,
    fields: g.fields.map((f) => {
      const secret = SECRET_KEYS.includes(f.key);
      const value = cfg(f.key);
      return { ...f, secret, value: secret ? mask(value) : value ?? "", source: cfgSource(f.key) };
    }),
  }));

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader title="Settings" subtitle="Connections, reminders and backups. Keys and passwords are saved encrypted on your PC." />
      <div className="grid gap-6 xl:grid-cols-2 uw:gap-8">
        <Card
          id="connections"
          className="scroll-mt-6 xl:row-span-2"
          title={
            <>
              <PlugZap size={14} /> Connections
            </>
          }
          subtitle="A value saved here wins over the same line in .env.local. Keys show only their last 4 characters."
        >
          <Connections groups={groups} />
        </Card>
        <Card
          title={
            <>
              <Bell size={14} /> Reminders
            </>
          }
          subtitle="They show on Today after their time. With phone notifications on, each one is also sent once to your phone."
        >
          <ReminderSettingsForm initial={settings} />
        </Card>
        <Card
          title={
            <>
              <DatabaseBackup size={14} /> Backups
            </>
          }
          subtitle="A copy of everything is made every day the dashboard runs. The last 30 are kept."
        >
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs text-muted">Folder</dt>
              <dd className="break-all font-mono text-xs">{backup.dir}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Last backup</dt>
              <dd>{backup.last ? formatDay(backup.last.slice(0, 10)) : "None yet"}</dd>
            </div>
            {backup.error && <p className="text-danger">Last attempt failed: {backup.error}</p>}
          </dl>
        </Card>
      </div>
    </div>
  );
}
