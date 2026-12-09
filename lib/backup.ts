import Database from "better-sqlite3";
import { copyFile, mkdir, readdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { TIME_ZONE } from "@/lib/dates";

// Daily backups of everything you typed into the dashboard.
// - The database (prisma/dev.db) is copied with SQLite's own backup, which is safe while the app is running.
// - Trade screenshots from /uploads are copied too (only new ones).
// - The last 30 daily copies are kept, older ones are removed.

const KEEP_DAYS = 30;
const PREFIX = "dashboard-";

/** The database file, from DATABASE_URL ("file:./prisma/dev.db"). */
export function databaseFile(): string {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  return path.resolve(process.cwd(), url.replace(/^file:/, ""));
}

/**
 * Where backups go: BACKUP_DIR from .env.local, otherwise "Dashboard backups" in your OneDrive,
 * otherwise a "backups" folder next to the app.
 */
export function backupDir(): string {
  if (process.env.BACKUP_DIR?.trim()) return path.resolve(process.env.BACKUP_DIR.trim());
  const oneDrive = process.env.OneDrive || process.env.OneDriveConsumer || path.join(os.homedir(), "OneDrive");
  if (oneDrive && existsSync(oneDrive)) return path.join(oneDrive, "Dashboard backups");
  return path.resolve(process.cwd(), "backups");
}

/** Local date as yyyy-mm-dd in the dashboard time zone. */
function today(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(new Date());
}

/** Writes a consistent copy of the database to `dest`. */
export async function copyDatabase(dest: string): Promise<void> {
  const source = new Database(databaseFile(), { readonly: true, fileMustExist: true });
  try {
    await source.backup(dest);
  } finally {
    source.close();
  }
}

async function copyUploads(dir: string) {
  const from = path.resolve(process.cwd(), "uploads");
  if (!existsSync(from)) return;
  const to = path.join(dir, "uploads");
  await mkdir(to, { recursive: true });
  for (const name of await readdir(from)) {
    const target = path.join(to, name);
    if (!existsSync(target)) await copyFile(path.join(from, name), target);
  }
}

/** The key that unlocks secrets saved on the Settings page; a database backup is useless for those without it. */
async function copyKeyFile(dir: string) {
  const key = path.join(path.dirname(databaseFile()), "settings.key");
  if (existsSync(key)) await copyFile(key, path.join(dir, "settings.key"));
}

async function removeOld(dir: string) {
  const files = (await readdir(dir)).filter((f) => f.startsWith(PREFIX) && f.endsWith(".db")).sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP_DAYS))) {
    await rm(path.join(dir, f), { force: true });
  }
}

export type BackupStatus = { dir: string; last: string | null; error: string | null };
let lastError: string | null = null;

/** Makes today's backup if it doesn't exist yet. Returns the file, or null if it was already there. */
export async function backupIfDue(): Promise<string | null> {
  const dir = backupDir();
  const file = path.join(dir, `${PREFIX}${today()}.db`);
  try {
    if (existsSync(file)) return null;
    await mkdir(dir, { recursive: true });
    const tmp = `${file}.part`;
    await copyDatabase(tmp);
    await copyFile(tmp, file);
    await rm(tmp, { force: true });
    await copyUploads(dir);
    await copyKeyFile(dir);
    await removeOld(dir);
    lastError = null;
    console.log(`[backup] Saved ${file}`);
    return file;
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    console.error(`[backup] Failed: ${lastError}`);
    return null;
  }
}

export async function backupStatus(): Promise<BackupStatus> {
  const dir = backupDir();
  let last: string | null = null;
  try {
    const files = (await readdir(dir)).filter((f) => f.startsWith(PREFIX) && f.endsWith(".db")).sort();
    const newest = files.at(-1);
    if (newest) last = (await stat(path.join(dir, newest))).mtime.toISOString();
  } catch {
    // Folder doesn't exist yet.
  }
  return { dir, last, error: lastError };
}

const g = globalThis as unknown as { backupTimer?: NodeJS.Timeout };

/** Checks once at start and then every hour, so a backup is made every day the app runs. */
export function startBackups() {
  if (g.backupTimer || process.env.BACKUP_DISABLED === "1") return;
  void backupIfDue();
  g.backupTimer = setInterval(() => void backupIfDue(), 60 * 60 * 1000);
  g.backupTimer.unref?.();
}
