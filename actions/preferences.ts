"use server";

import path from "node:path";
import { mkdir } from "node:fs/promises";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { backupDir, copyDatabase } from "@/lib/backup";
import { loadConfig } from "@/lib/config";
import { saveModulesOff } from "@/lib/modules";
import { MODULE_KEYS, type ModuleKey } from "@/lib/module-list";
import { saveSourcesOff, type SourceKey } from "@/lib/sources";
import { markStartOver } from "@/lib/onboarding";

export async function saveModules(on: string[]) {
  await saveModulesOff(MODULE_KEYS.filter((k) => !on.includes(k)) as ModuleKey[]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveSources(off: string[]) {
  await saveSourcesOff(off as SourceKey[]);
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Deletes everything you entered and starts fresh (the setup wizard shows again).
 * A full copy of the database is saved in the backup folder first.
 */
export async function deleteAllData(confirmText: string) {
  if (confirmText.trim().toUpperCase() !== "DELETE") return { error: 'Type DELETE to confirm.' };
  const dir = backupDir();
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "");
  const backup = path.join(dir, `before-delete-all-${stamp}.db`);
  try {
    await copyDatabase(backup);
  } catch (e) {
    return { error: `Could not make a safety copy first, so nothing was deleted. (${e instanceof Error ? e.message : String(e)})` };
  }
  const tables = await db.$queryRawUnsafe<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma_%'",
  );
  await db.$executeRawUnsafe("PRAGMA foreign_keys = OFF");
  try {
    for (const t of tables) await db.$executeRawUnsafe(`DELETE FROM "${t.name.replace(/"/g, "")}"`);
  } finally {
    await db.$executeRawUnsafe("PRAGMA foreign_keys = ON");
  }
  // Updates run `npm run setup`, which must not put the example data back.
  await db.setting.create({ data: { key: "demoRemoved", value: new Date().toISOString() } });
  await markStartOver();
  await loadConfig();
  revalidatePath("/", "layout");
  return { ok: true, backup };
}
