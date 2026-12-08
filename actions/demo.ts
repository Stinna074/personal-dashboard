"use server";

import { revalidatePath } from "next/cache";
import { removeDemoData, type DemoGroupKey } from "@/lib/demo";

const KEYS: DemoGroupKey[] = ["tasks", "habitLogs", "health", "trades", "content", "money", "savings", "goals"];

export async function removeDemoAction(keys: string[]) {
  const chosen = KEYS.filter((k) => keys.includes(k));
  if (!chosen.length) return { error: "Tick at least one part." };
  try {
    const res = await removeDemoData(chosen);
    revalidatePath("/", "layout");
    return { ok: true, ...res };
  } catch (err) {
    return { error: `Nothing was removed: ${err instanceof Error ? err.message : String(err)}` };
  }
}
