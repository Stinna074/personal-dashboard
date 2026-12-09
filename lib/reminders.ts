import "server-only";
import { db } from "@/lib/db";
import { TIME_ZONE, todayKey } from "@/lib/dates";
import { defaultReviewWeek } from "@/lib/review";
import { reviewAnswered } from "@/lib/review-types";
import { DEFAULT_REMINDERS, REMINDER_LABELS, type ActiveReminder, type ReminderId, type ReminderSettings } from "@/lib/reminder-types";
import { modulesOff } from "@/lib/modules";
import { nextBirthday } from "@/lib/people";
import { adminStatus, daysUntil, remindList } from "@/lib/life-admin";

const KEY = "reminders";

export async function getReminderSettings(): Promise<ReminderSettings> {
  const row = await db.setting.findUnique({ where: { key: KEY } });
  if (!row) return DEFAULT_REMINDERS;
  try {
    const saved = JSON.parse(row.value) as Partial<ReminderSettings>;
    return {
      ...DEFAULT_REMINDERS,
      ...saved,
      habits: { ...DEFAULT_REMINDERS.habits, ...saved.habits },
      trading: { ...DEFAULT_REMINDERS.trading, ...saved.trading },
      review: { ...DEFAULT_REMINDERS.review, ...saved.review },
      dates: { ...DEFAULT_REMINDERS.dates, ...saved.dates },
      shutdown: { ...DEFAULT_REMINDERS.shutdown, ...saved.shutdown },
    };
  } catch {
    return DEFAULT_REMINDERS;
  }
}

export async function saveReminderSettings(s: ReminderSettings) {
  const value = JSON.stringify(s);
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** "21:05" and the weekday (0 = Sunday) in Amsterdam. */
function amsterdamClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { time: `${get("hour").replace("24", "00")}:${get("minute")}`, weekday };
}

const dismissKey = (id: ReminderId) => `reminderDismissed:${id}`;
const sentKey = (id: ReminderId) => `reminderSent:${id}`;

/** Reminders that are due right now (after their time today, and not dismissed today). */
export async function activeReminders(now = new Date()): Promise<ActiveReminder[]> {
  const settings = await getReminderSettings();
  const today = todayKey();
  const { time, weekday } = amsterdamClock(now);
  const out: ActiveReminder[] = [];

  const dismissed = new Set(
    (await db.setting.findMany({ where: { key: { startsWith: "reminderDismissed:" } } })).filter((r) => r.value === today).map((r) => r.key),
  );
  const off = await modulesOff();
  const due = (id: ReminderId) => settings[id].on && time >= settings[id].time && !dismissed.has(dismissKey(id));

  if (due("habits") && !off.has("health")) {
    const habits = await db.habit.findMany({ where: { active: true, frequency: "daily" }, select: { id: true } });
    const done = await db.habitLog.count({ where: { day: today, habitId: { in: habits.map((h) => h.id) } } });
    const open = habits.length - done;
    if (open > 0) out.push({ id: "habits", title: REMINDER_LABELS.habits.title, text: `${open} habit${open === 1 ? "" : "s"} not ticked off yet today.`, href: "/habits" });
  }

  if (due("trading") && !off.has("trading") && weekday >= 1 && weekday <= 5) {
    const trades = await db.trade.count({ where: { day: today } });
    if (trades === 0) out.push({ id: "trading", title: REMINDER_LABELS.trading.title, text: "No trades logged today. Log them, or dismiss if you didn't trade.", href: "/trading" });
  }

  if (due("review") && weekday === 0) {
    const review = await db.weeklyReview.findUnique({ where: { weekStart: defaultReviewWeek(today) }, select: { answers: true } });
    if (!reviewAnswered(review?.answers)) out.push({ id: "review", title: REMINDER_LABELS.review.title, text: "Your weekly review is ready to fill in.", href: "/review" });
  }

  if (due("dates")) {
    const parts: string[] = [];
    if (!off.has("people")) {
      for (const p of await db.person.findMany({ where: { birthMonth: { not: null } } })) {
        const b = nextBirthday(p, today);
        if (b && b.inDays <= 1) parts.push(`${p.name}'s birthday is ${b.inDays === 0 ? "today" : "tomorrow"}${b.turns ? ` (turns ${b.turns})` : ""}`);
      }
    }
    if (!off.has("admin")) {
      for (const a of await db.adminItem.findMany({ where: { doneAt: null } })) {
        const left = daysUntil(a.dueDay, today);
        if (left === 0) parts.push(`${a.title}: due today`);
        else if (left === -1) parts.push(`${a.title}: overdue since yesterday`);
        else if (left > 0 && remindList(a.remindDays).includes(left)) parts.push(`${a.title}: in ${left} ${left === 1 ? "day" : "days"}`);
        else if (adminStatus(a, today) === "overdue" && weekday === 1) parts.push(`${a.title}: still overdue`);
      }
    }
    if (parts.length) out.push({ id: "dates", title: REMINDER_LABELS.dates.title, text: parts.slice(0, 4).join(". ") + (parts.length > 4 ? `, and ${parts.length - 4} more.` : "."), href: off.has("admin") ? "/people" : "/life-admin" });
  }

  if (due("shutdown")) {
    const note = await db.dailyNote.findUnique({ where: { day: today }, select: { shutdownAt: true } });
    if (!note?.shutdownAt) out.push({ id: "shutdown", title: REMINDER_LABELS.shutdown.title, text: "Two minutes: move what's left, pick tomorrow's top 3.", href: "/" });
  }
  return out;
}

export async function dismissReminder(id: ReminderId) {
  const key = dismissKey(id);
  const value = todayKey();
  await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/** Sends one short line to the phone. Only the title and that line leave the PC. */
export async function sendPush(settings: ReminderSettings, title: string, message: string, href?: string): Promise<{ ok: boolean; error?: string }> {
  if (!settings.ntfyTopic) return { ok: false, error: "No topic set." };
  const server = (settings.ntfyServer || DEFAULT_REMINDERS.ntfyServer).replace(/\/+$/, "");
  const headers: Record<string, string> = { Title: title, Tags: "bell" };
  if (settings.openUrl) headers.Click = settings.openUrl.replace(/\/+$/, "") + (href ?? "");
  try {
    const res = await fetch(`${server}/${encodeURIComponent(settings.ntfyTopic)}`, { method: "POST", body: message, headers, signal: AbortSignal.timeout(10_000) });
    return res.ok ? { ok: true } : { ok: false, error: `ntfy answered ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not reach ntfy" };
  }
}

/** Runs every few minutes on the server: pushes each due reminder once per day. */
export async function pushDueReminders() {
  const settings = await getReminderSettings();
  if (!settings.push || !settings.ntfyTopic) return;
  const today = todayKey();
  for (const r of await activeReminders()) {
    const key = sentKey(r.id);
    const sent = await db.setting.findUnique({ where: { key } });
    if (sent?.value === today) continue;
    const res = await sendPush(settings, r.title, r.text, r.href);
    if (res.ok) await db.setting.upsert({ where: { key }, create: { key, value: today }, update: { value: today } });
  }
}

const g = globalThis as unknown as { reminderTimer?: ReturnType<typeof setInterval> };

export function startReminders() {
  if (g.reminderTimer) return;
  const tick = () => void pushDueReminders().catch((e) => console.error("[reminders]", e));
  g.reminderTimer = setInterval(tick, 5 * 60 * 1000);
  g.reminderTimer.unref?.();
  setTimeout(tick, 30_000).unref?.();
}
