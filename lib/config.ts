import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { databaseFile } from "@/lib/backup";

// Settings you can change on the Settings page instead of in .env.local.
// A value saved in the app wins over the same line in .env.local.
// Secrets (keys, passwords) are stored encrypted in the database with AES-256-GCM.
// The encryption key is a random file next to the database (prisma/settings.key),
// which is never committed to git and is copied along with the daily backup.

export type ConfigKey =
  | "USER_NAME"
  | "USER_ABOUT"
  | "WEATHER_PLACE"
  | "WEATHER_LAT"
  | "WEATHER_LON"
  | "ANTHROPIC_API_KEY"
  | "ANTHROPIC_MODEL"
  | "ICLOUD_USERNAME"
  | "ICLOUD_APP_PASSWORD"
  | "ICLOUD_CALENDARS"
  | "CALENDAR_ICS_URLS"
  | "HEALTH_TOKEN"
  | "FINNHUB_API_KEY";

export const SECRET_KEYS: ConfigKey[] = ["ANTHROPIC_API_KEY", "ICLOUD_APP_PASSWORD", "CALENDAR_ICS_URLS", "HEALTH_TOKEN", "FINNHUB_API_KEY"];
export const CONFIG_KEYS: ConfigKey[] = [
  "USER_NAME",
  "USER_ABOUT",
  "WEATHER_PLACE",
  "WEATHER_LAT",
  "WEATHER_LON",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_MODEL",
  "ICLOUD_USERNAME",
  "ICLOUD_APP_PASSWORD",
  "ICLOUD_CALENDARS",
  "CALENDAR_ICS_URLS",
  "HEALTH_TOKEN",
  "FINNHUB_API_KEY",
];

const PREFIX = "config:";
const g = globalThis as unknown as { appConfig?: Map<string, string>; appConfigLoading?: Promise<void> };

export function keyFile(): string {
  return path.join(path.dirname(databaseFile()), "settings.key");
}

function encryptionKey(create: boolean): Buffer | null {
  const file = keyFile();
  if (existsSync(file)) {
    const key = Buffer.from(readFileSync(file, "utf8").trim(), "base64");
    if (key.length === 32) return key;
  }
  if (!create) return null;
  const key = randomBytes(32);
  writeFileSync(file, key.toString("base64"), { mode: 0o600 });
  return key;
}

function encrypt(plain: string): string {
  const key = encryptionKey(true)!;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `enc:v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${data.toString("base64")}`;
}

function decrypt(stored: string): string | null {
  if (!stored.startsWith("enc:v1:")) return stored;
  const key = encryptionKey(false);
  if (!key) return null;
  try {
    const [iv, tag, data] = stored.slice(7).split(":").map((p) => Buffer.from(p, "base64"));
    const d = createDecipheriv("aes-256-gcm", key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString("utf8");
  } catch {
    return null; // wrong or missing key file: fall back to .env.local
  }
}

/** Reads the saved settings into memory. Called at start-up and after every save. */
export async function loadConfig(): Promise<void> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: PREFIX } } });
  const map = new Map<string, string>();
  for (const r of rows) {
    const value = decrypt(r.value);
    if (value) map.set(r.key.slice(PREFIX.length), value);
  }
  g.appConfig = map;
}

/** Makes sure the saved settings are in memory (cheap after the first call). */
export async function ensureConfig(): Promise<void> {
  if (g.appConfig) return;
  g.appConfigLoading ??= loadConfig().finally(() => (g.appConfigLoading = undefined));
  await g.appConfigLoading;
}

/** A setting: the value saved in the app, otherwise the line in .env.local. */
export function cfg(key: ConfigKey): string | undefined {
  const saved = g.appConfig?.get(key);
  if (saved) return saved;
  const env = process.env[key]?.trim();
  return env || undefined;
}

/** Where a setting comes from, for the Settings page. */
export function cfgSource(key: ConfigKey): "app" | "env" | null {
  if (g.appConfig?.get(key)) return "app";
  return process.env[key]?.trim() ? "env" : null;
}

export async function saveConfig(key: ConfigKey, value: string | null): Promise<void> {
  const k = PREFIX + key;
  const clean = value?.trim() ?? "";
  if (!clean) {
    await db.setting.deleteMany({ where: { key: k } });
  } else {
    const stored = SECRET_KEYS.includes(key) ? encrypt(clean) : clean;
    await db.setting.upsert({ where: { key: k }, create: { key: k, value: stored }, update: { value: stored } });
  }
  await loadConfig();
}

/** "••••••••abcd" */
export function mask(value: string | undefined): string {
  if (!value) return "";
  return `${"•".repeat(8)}${value.slice(-4)}`;
}
