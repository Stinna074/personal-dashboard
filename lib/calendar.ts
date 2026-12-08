import "server-only";
import ICAL from "ical.js";
import { createDAVClient } from "tsdav";
import { addDays, dayKey, formatTime } from "@/lib/dates";
import { cfg } from "@/lib/config";

// Apple Calendar (iCloud) — read only.
//
// Option 1 (recommended): CalDAV with an app-specific password.
//   ICLOUD_USERNAME      your Apple ID e-mail
//   ICLOUD_APP_PASSWORD  app-specific password from account.apple.com
//   ICLOUD_CALENDARS     optional, comma-separated calendar names to show
// Option 2: public calendar links (iCloud "Public Calendar" share links).
//   CALENDAR_ICS_URLS    comma-separated webcal:// or https:// links

export type CalendarEvent = {
  id: string;
  title: string;
  day: string; // "YYYY-MM-DD" in Amsterdam time
  allDay: boolean;
  start: string; // ISO
  end: string; // ISO
  startTime: string | null; // "09:30"
  endTime: string | null;
  calendar: string;
  color: string;
  location: string | null;
};

export type AgendaResult =
  | { status: "ok"; events: CalendarEvent[] }
  | { status: "not-configured" }
  | { status: "error"; message: string };

const DEFAULT_COLOR = "#a8441e";
const CACHE_MS = 5 * 60 * 1000;
const ERROR_CACHE_MS = 60 * 1000;
const cache = new Map<string, { at: number; ttl: number; result: AgendaResult }>();

export function calendarConfigured(): boolean {
  return Boolean(
    (cfg("ICLOUD_USERNAME") && cfg("ICLOUD_APP_PASSWORD")) || cfg("CALENDAR_ICS_URLS"),
  );
}

/** Events from `fromDay` for `days` days (Amsterdam days), sorted. Cached for 5 minutes. */
export async function getAgenda(fromDay: string, days = 2): Promise<AgendaResult> {
  if (!calendarConfigured()) return { status: "not-configured" };
  const key = `${fromDay}:${days}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.result;

  let result: AgendaResult;
  try {
    const lastDay = addDays(fromDay, days - 1);
    // Ask a slightly wider window, then filter on the Amsterdam day.
    const rangeStart = new Date(`${addDays(fromDay, -1)}T00:00:00Z`);
    const rangeEnd = new Date(`${addDays(lastDay, 2)}T00:00:00Z`);
    const sources = await loadSources(rangeStart, rangeEnd);
    const events: CalendarEvent[] = [];
    for (const src of sources) {
      for (const ics of src.objects) {
        events.push(...expandIcs(ics, src.name, src.color, rangeStart, rangeEnd));
      }
    }
    const seen = new Set<string>();
    const filtered = events
      .filter((e) => e.day >= fromDay && e.day <= lastDay)
      .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
      .sort((a, b) =>
        a.day !== b.day ? a.day.localeCompare(b.day) : a.allDay !== b.allDay ? (a.allDay ? -1 : 1) : a.start.localeCompare(b.start),
      );
    result = { status: "ok", events: filtered };
    cache.set(key, { at: Date.now(), ttl: CACHE_MS, result });
  } catch (err) {
    result = { status: "error", message: friendlyError(err) };
    cache.set(key, { at: Date.now(), ttl: ERROR_CACHE_MS, result });
  }
  return result;
}

type Source = { name: string; color: string; objects: string[] };

async function loadSources(rangeStart: Date, rangeEnd: Date): Promise<Source[]> {
  const sources: Source[] = [];
  const username = cfg("ICLOUD_USERNAME");
  const password = cfg("ICLOUD_APP_PASSWORD");

  if (username && password) {
    const client = await createDAVClient({
      serverUrl: "https://caldav.icloud.com",
      credentials: { username, password },
      authMethod: "Basic",
      defaultAccountType: "caldav",
    });
    const wanted = listEnv("ICLOUD_CALENDARS").map((n) => n.toLowerCase());
    const calendars = (await client.fetchCalendars()).filter((c) => {
      if (c.components && !c.components.includes("VEVENT")) return false; // skip Reminders lists
      if (wanted.length === 0) return true;
      return wanted.includes(displayName(c.displayName).toLowerCase());
    });
    const results = await Promise.all(
      calendars.map(async (calendar) => {
        const objects = await client.fetchCalendarObjects({
          calendar,
          timeRange: { start: rangeStart.toISOString(), end: rangeEnd.toISOString() },
        });
        return {
          name: displayName(calendar.displayName),
          color: cleanColor(calendar.calendarColor),
          objects: objects.map((o) => (typeof o.data === "string" ? o.data : "")).filter(Boolean),
        };
      }),
    );
    sources.push(...results);
  }

  for (const raw of listEnv("CALENDAR_ICS_URLS")) {
    const url = raw.replace(/^webcal:\/\//i, "https://");
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Calendar link answered ${res.status}`);
    const text = await res.text();
    sources.push({ name: calendarNameFromIcs(text) ?? "Calendar", color: DEFAULT_COLOR, objects: [text] });
  }
  return sources;
}

/** Turns one iCalendar text into the events (and recurring occurrences) inside the range. */
export function expandIcs(ics: string, calendar: string, color: string, rangeStart: Date, rangeEnd: Date): CalendarEvent[] {
  const root = new ICAL.Component(ICAL.parse(ics));
  for (const tz of root.getAllSubcomponents("vtimezone")) {
    try {
      ICAL.TimezoneService.register(tz);
    } catch {
      // ignore broken timezone blocks
    }
  }

  const vevents = root.getAllSubcomponents("vevent");
  const masters = new Map<string, InstanceType<typeof ICAL.Event>>();
  const exceptions: InstanceType<typeof ICAL.Event>[] = [];
  for (const comp of vevents) {
    const ev = new ICAL.Event(comp);
    if (comp.hasProperty("recurrence-id")) exceptions.push(ev);
    else masters.set(ev.uid, ev);
  }
  for (const ex of exceptions) {
    const master = masters.get(ex.uid);
    if (master) master.relateException(ex);
    else masters.set(`${ex.uid}:${ex.recurrenceId?.toString()}`, ex); // orphan exception: show as is
  }

  const out: CalendarEvent[] = [];
  const startMs = rangeStart.getTime();
  const endMs = rangeEnd.getTime();

  for (const ev of masters.values()) {
    const status = String(ev.component.getFirstPropertyValue("status") ?? "").toUpperCase();
    if (status === "CANCELLED") continue;

    if (ev.isRecurring()) {
      const it = ev.iterator();
      let next = it.next();
      let guard = 0;
      while (next && guard++ < 20_000) {
        if (next.toJSDate().getTime() >= endMs) break;
        const det = ev.getOccurrenceDetails(next);
        const s = det.startDate;
        const e = det.endDate;
        if (e.toJSDate().getTime() > startMs) {
          out.push(...toEvents(`${ev.uid}:${det.recurrenceId.toString()}`, det.item, s, e, calendar, color));
        }
        next = it.next();
      }
    } else if (ev.startDate) {
      const s = ev.startDate;
      const e = ev.endDate ?? ev.startDate;
      if (s.toJSDate().getTime() < endMs && Math.max(e.toJSDate().getTime(), s.toJSDate().getTime() + 1) > startMs) {
        out.push(...toEvents(ev.uid, ev, s, e, calendar, color));
      }
    }
  }
  return out;
}

type ICalTime = InstanceType<typeof ICAL.Time>;

function toEvents(
  id: string,
  item: InstanceType<typeof ICAL.Event>,
  s: ICalTime,
  e: ICalTime,
  calendar: string,
  color: string,
): CalendarEvent[] {
  const title = item.summary?.trim() || "(no title)";
  const location = item.location?.trim() || null;
  if (s.isDate) {
    // All-day: DTEND is exclusive. Repeat on every day it covers (max 31).
    const first = s.toString().slice(0, 10);
    const endExclusive = e.isDate ? e.toString().slice(0, 10) : addDays(first, 1);
    const list: CalendarEvent[] = [];
    for (let d = first, i = 0; (d < endExclusive || i === 0) && i < 31; d = addDays(d, 1), i++) {
      list.push({
        id: `${id}@${d}`,
        title,
        day: d,
        allDay: true,
        start: `${d}T00:00:00`,
        end: `${d}T23:59:59`,
        startTime: null,
        endTime: null,
        calendar,
        color,
        location,
      });
    }
    return list;
  }
  const start = s.toJSDate();
  const end = e.toJSDate();
  return [
    {
      id,
      title,
      day: dayKey(start),
      allDay: false,
      start: start.toISOString(),
      end: end.toISOString(),
      startTime: formatTime(start),
      endTime: formatTime(end),
      calendar,
      color,
      location,
    },
  ];
}

function listEnv(name: "ICLOUD_CALENDARS" | "CALENDAR_ICS_URLS"): string[] {
  return (cfg(name) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function displayName(name: unknown): string {
  if (typeof name === "string" && name.trim()) return name.trim();
  return "Calendar";
}

function cleanColor(color: string | undefined): string {
  if (color && /^#[0-9a-f]{6}/i.test(color)) return color.slice(0, 7);
  return DEFAULT_COLOR;
}

function calendarNameFromIcs(ics: string): string | null {
  const m = ics.match(/^X-WR-CALNAME:(.+)$/m);
  return m ? m[1].trim() : null;
}

function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/401|unauthori[sz]ed|Invalid credentials/i.test(msg)) {
    return "iCloud refused the login. Check ICLOUD_USERNAME and use an app-specific password (not your normal Apple ID password).";
  }
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|timeout|aborted/i.test(msg)) {
    return "Could not reach the calendar server. Check your internet connection.";
  }
  return `Calendar error: ${msg.slice(0, 160)}`;
}

/** For the Settings page: tries the calendar connection now, without the cache. */
export async function testCalendar(): Promise<{ ok: boolean; text: string }> {
  if (!calendarConfigured()) return { ok: false, text: "Not set up" };
  try {
    const now = new Date();
    const sources = await loadSources(now, new Date(now.getTime() + 86_400_000));
    cache.clear();
    return { ok: true, text: `Connected, ${sources.length} calendar${sources.length === 1 ? "" : "s"}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, text: /401|unauthor/i.test(msg) ? "Apple refused the login. Check the Apple ID and app-specific password." : msg.slice(0, 120) };
  }
}
