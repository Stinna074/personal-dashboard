import "server-only";
import { db } from "@/lib/db";

// Outside data sources without an official free licence can be switched off in Settings.
//   yahoo         stock, ETF, currency and NQ futures prices (unofficial Yahoo Finance endpoint)
//   forexfactory  economic calendar on Trading (Forex Factory weekly feed)
export type SourceKey = "yahoo" | "forexfactory";
export const SOURCE_KEYS: SourceKey[] = ["yahoo", "forexfactory"];
const KEY = "dataSources";

export async function sourcesOff(): Promise<SourceKey[]> {
  const row = await db.setting.findUnique({ where: { key: KEY } });
  try {
    return row ? (JSON.parse(row.value) as SourceKey[]).filter((k) => SOURCE_KEYS.includes(k)) : [];
  } catch {
    return [];
  }
}

export async function sourceOn(key: SourceKey) {
  return !(await sourcesOff()).includes(key);
}

export async function saveSourcesOff(off: SourceKey[]) {
  const value = JSON.stringify(off.filter((k) => SOURCE_KEYS.includes(k)));
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
