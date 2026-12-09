import "server-only";
import { db } from "@/lib/db";
import { MODULE_KEYS, type ModuleKey } from "@/lib/module-list";

const KEY = "modulesOff";

/** The areas that are turned off. Everything is on until you change it. */
export async function modulesOff(): Promise<Set<ModuleKey>> {
  const row = await db.setting.findUnique({ where: { key: KEY } });
  if (!row) return new Set();
  try {
    const list = JSON.parse(row.value) as string[];
    return new Set(list.filter((k): k is ModuleKey => (MODULE_KEYS as string[]).includes(k)));
  } catch {
    return new Set();
  }
}

export async function saveModulesOff(keys: ModuleKey[]) {
  const value = JSON.stringify([...new Set(keys.filter((k) => (MODULE_KEYS as string[]).includes(k)))]);
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Small helper for pages: `const on = await modulesOn(); if (on("trading")) …` */
export async function modulesOn(): Promise<(key: ModuleKey) => boolean> {
  const off = await modulesOff();
  return (key) => !off.has(key);
}
