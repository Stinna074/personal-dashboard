"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { dismissReminder, getReminderSettings, saveReminderSettings, sendPush } from "@/lib/reminders";
import { DEFAULT_REMINDERS, type ReminderId, type ReminderSettings } from "@/lib/reminder-types";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function updateReminderSettings(input: ReminderSettings) {
  const clean = (r: { on: boolean; time: string }, fallback: string) => ({ on: !!r.on, time: TIME.test(r.time) ? r.time : fallback });
  const server = input.ntfyServer.trim() || DEFAULT_REMINDERS.ntfyServer;
  if (!/^https?:\/\/[^\s]+$/.test(server)) return { error: "The ntfy server must start with https://" };
  const openUrl = input.openUrl.trim();
  if (openUrl && !/^https?:\/\/[^\s]+$/.test(openUrl)) return { error: "The link must start with http:// or https://" };
  const topic = input.ntfyTopic.trim();
  if (topic && !/^[A-Za-z0-9_-]{1,64}$/.test(topic)) return { error: "The topic may only hold letters, numbers, - and _." };
  if (input.push && !topic) return { error: "Make a topic first." };
  await saveReminderSettings({
    habits: clean(input.habits, DEFAULT_REMINDERS.habits.time),
    trading: clean(input.trading, DEFAULT_REMINDERS.trading.time),
    review: clean(input.review, DEFAULT_REMINDERS.review.time),
    dates: clean(input.dates ?? DEFAULT_REMINDERS.dates, DEFAULT_REMINDERS.dates.time),
    shutdown: clean(input.shutdown ?? DEFAULT_REMINDERS.shutdown, DEFAULT_REMINDERS.shutdown.time),
    push: !!input.push,
    ntfyServer: server,
    ntfyTopic: topic,
    openUrl,
  });
  revalidatePath("/");
  revalidatePath("/settings");
  return { ok: true };
}

export async function newTopic() {
  return `dashboard-${randomBytes(12).toString("hex")}`;
}

export async function sendTestPush() {
  const s = await getReminderSettings();
  return sendPush(s, "Dashboard", "Test: phone notifications work.");
}

export async function dismiss(id: ReminderId) {
  await dismissReminder(id);
  revalidatePath("/");
}
