"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { CONFIG_KEYS, cfg, ensureConfig, saveConfig, type ConfigKey } from "@/lib/config";
import { ai, aiConfigured, aiErrorMessage, aiModel } from "@/lib/ai/client";
import { testCalendar } from "@/lib/calendar";
import { db } from "@/lib/db";
import { formatDay } from "@/lib/dates";

export type TestResult = { ok: boolean; text: string };

const LIMITS: Partial<Record<ConfigKey, RegExp>> = {
  WEATHER_LAT: /^-?\d{1,2}(\.\d+)?$/,
  WEATHER_LON: /^-?\d{1,3}(\.\d+)?$/,
  ICLOUD_USERNAME: /^\S+@\S+$/,
};

/** Saves one setting. An empty value removes the app value (then .env.local is used again, if it has one). */
export async function saveSetting(key: ConfigKey, value: string) {
  if (!CONFIG_KEYS.includes(key)) return { error: "Unknown setting." };
  const clean = value.trim().slice(0, 2000);
  if (clean && LIMITS[key] && !LIMITS[key]!.test(clean)) return { error: "That doesn't look right." };
  if (key === "HEALTH_TOKEN" && clean && clean.length < 16) return { error: "Use at least 16 characters." };
  await saveConfig(key, clean || null);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Makes a new random health token, saves it and returns it once so you can paste it into the iPhone app. */
export async function newHealthToken() {
  const token = randomBytes(24).toString("hex");
  await saveConfig("HEALTH_TOKEN", token);
  revalidatePath("/", "layout");
  return token;
}

/** Shows the health token so you can copy it again (only the health token can be shown). */
export async function revealHealthToken() {
  await ensureConfig();
  return cfg("HEALTH_TOKEN") ?? "";
}

export async function testConnection(kind: "claude" | "calendar" | "finnhub" | "health"): Promise<TestResult> {
  await ensureConfig();
  if (kind === "claude") {
    if (!aiConfigured()) return { ok: false, text: "No key yet" };
    try {
      await ai().models.retrieve(aiModel());
      return { ok: true, text: `Connected, model ${aiModel()}` };
    } catch (e) {
      return { ok: false, text: aiErrorMessage(e) };
    }
  }
  if (kind === "calendar") return testCalendar();
  if (kind === "finnhub") {
    const key = cfg("FINNHUB_API_KEY");
    if (!key) return { ok: false, text: "No key yet" };
    try {
      const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=AAPL&token=${encodeURIComponent(key)}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (res.status === 401 || res.status === 403) return { ok: false, text: "Finnhub refused the key." };
      return res.ok ? { ok: true, text: "Connected" } : { ok: false, text: `Finnhub answered ${res.status}` };
    } catch {
      return { ok: false, text: "Could not reach Finnhub." };
    }
  }
  const token = cfg("HEALTH_TOKEN");
  if (!token) return { ok: false, text: "No token yet" };
  const last = await db.healthMetric.findFirst({ orderBy: { day: "desc" }, select: { day: true } });
  return last ? { ok: true, text: `Token set, last data ${formatDay(last.day)}` } : { ok: true, text: "Token set, no data received yet" };
}
