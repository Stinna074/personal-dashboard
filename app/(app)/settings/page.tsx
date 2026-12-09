import Link from "next/link";
import { Bell, DatabaseBackup, FolderDown, LayoutGrid, MapPin, PlugZap, Radio, ShieldCheck } from "lucide-react";
import { modulesOff } from "@/lib/modules";
import { sourcesOff } from "@/lib/sources";
import { hasDemoData } from "@/lib/demo";
import { ModulesSettings, PlaceSettings, SourcesSettings } from "@/components/settings/area-settings";
import { DataSettings } from "@/components/settings/data-settings";
import { getReminderSettings } from "@/lib/reminders";
import { SECRET_KEYS, cfg, cfgSource, ensureConfig, mask, type ConfigKey } from "@/lib/config";
import { backupStatus } from "@/lib/backup";
import { formatDay } from "@/lib/dates";
import { Card, PageHeader } from "@/components/ui";
import { ReminderSettingsForm } from "@/components/settings/reminder-settings";
import { Connections, type GroupView } from "@/components/settings/connections";

export const dynamic = "force-dynamic";

type FieldDef = { key: ConfigKey; label: string; help?: string; placeholder?: string; multiline?: boolean };
const GROUPS: { id: string; title: string; text: string; test?: GroupView["test"]; fields: FieldDef[] }[] = [
  {
    id: "you",
    title: "You",
    text: "Your name on Today, and a few words about you so Claude's advice fits your life.",
    fields: [
      { key: "USER_NAME", label: "Your name" },
      {
        key: "USER_ABOUT",
        label: "About you (for Claude)",
        placeholder: "e.g. Student, works out 3 times a week, saving for a car, wants to read more",
        help: "Optional. Only sent to Claude when you use it.",
        multiline: true,
      },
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
  const [settings, backup, off, sources, demo] = await Promise.all([getReminderSettings(), backupStatus(), modulesOff(), sourcesOff(), hasDemoData()]);
  const placeName = cfg("WEATHER_PLACE");
  const lat = Number(cfg("WEATHER_LAT"));
  const lon = Number(cfg("WEATHER_LON"));
  const place = placeName && Number.isFinite(lat) && Number.isFinite(lon) && cfg("WEATHER_LAT") ? { name: placeName, detail: "", lat, lon } : null;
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
      <PageHeader
        title="Settings"
        subtitle="Areas, connections, reminders and your data. Keys and passwords are saved encrypted on this computer."
        actions={
          <Link href="/about" className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted hover:text-fg">
            <ShieldCheck size={15} /> About and privacy
          </Link>
        }
      />
      <Card
        id="areas"
        className="scroll-mt-6"
        title={
          <>
            <LayoutGrid size={14} /> Areas
          </>
        }
        subtitle="Use only what fits your life. Today, Week and Weekly review are always on."
      >
        <ModulesSettings off={[...off]} />
      </Card>
      <div className="grid gap-6 xl:grid-cols-2 uw:gap-8">
        <Card
          id="place"
          className="scroll-mt-6"
          title={
            <>
              <MapPin size={14} /> Weather place
            </>
          }
          subtitle="The town for the weather on Today."
        >
          <PlaceSettings initial={place} />
        </Card>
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
        <Card
          id="your-data"
          className="scroll-mt-6"
          title={
            <>
              <FolderDown size={14} /> Your data
            </>
          }
          subtitle={demo ? <>Example data is still mixed in. <Link href="/demo-data" className="underline">Review and remove it</Link>.</> : "Download or delete everything you entered."}
        >
          <DataSettings />
        </Card>
        <Card
          id="sources"
          className="scroll-mt-6"
          title={
            <>
              <Radio size={14} /> Free data sources
            </>
          }
          subtitle="Two free sources have no official licence for apps. Turn them off if you prefer; the rest keeps working."
        >
          <SourcesSettings off={sources} />
        </Card>
      </div>
    </div>
  );
}
