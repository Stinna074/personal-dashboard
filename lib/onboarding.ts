import "server-only";
import { db } from "@/lib/db";
import { cfg } from "@/lib/config";
import { SEED_TASKS } from "@/lib/demo";

const KEY = "onboarded";
const START_OVER = "startOver";

/** True for a brand-new install that hasn't been through the setup wizard yet. */
export async function needsOnboarding(): Promise<boolean> {
  if (await db.setting.findUnique({ where: { key: KEY } })) return false;
  // After "Delete all my data" the setup runs again, just like on a new install.
  if (await db.setting.findUnique({ where: { key: START_OVER } })) return true;
  if (await alreadyInUse()) {
    // Installed before the wizard existed: don't send an existing user through it.
    await markOnboarded();
    return false;
  }
  return true;
}

export async function markOnboarded() {
  const value = new Date().toISOString();
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  await db.setting.deleteMany({ where: { key: START_OVER } });
}

/** Called after everything was deleted: the next visit shows the setup again. */
export async function markStartOver() {
  const value = new Date().toISOString();
  await db.setting.upsert({ where: { key: START_OVER }, create: { key: START_OVER, value }, update: { value } });
}

async function alreadyInUse(): Promise<boolean> {
  if (cfg("USER_NAME")) return true;
  const [settings, chats, ownTasks, imported] = await Promise.all([
    db.setting.count({ where: { OR: [{ key: { startsWith: "config:" } }, { key: { in: ["demoRemoved", "reminders", "modulesOff"] } }] } }),
    db.chatMessage.count(),
    db.task.count({ where: { title: { notIn: SEED_TASKS } } }),
    db.transaction.count({ where: { importKey: { not: null } } }),
  ]);
  return settings + chats + ownTasks + imported > 0;
}
