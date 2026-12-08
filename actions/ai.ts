"use server";

import { revalidatePath } from "next/cache";
import { getMorningBrief } from "@/lib/ai/brief";
import { todayKey } from "@/lib/dates";

export async function regenerateBrief() {
  const result = await getMorningBrief(todayKey(), { force: true });
  revalidatePath("/");
  return result;
}
