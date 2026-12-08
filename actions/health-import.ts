"use server";

import { revalidatePath } from "next/cache";
import { ingestHealth } from "@/lib/health/ingest";

/** Upload a Health Auto Export JSON file by hand (the automatic route is /api/health/ingest). */
export async function importHealthFile(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a .json file from Health Auto Export." };
  if (file.size > 50_000_000) return { error: "The file is larger than 50 MB. Export fewer days." };
  try {
    const r = await ingestHealth(JSON.parse(await file.text()), "file");
    revalidatePath("/habits");
    revalidatePath("/");
    return r.saved ? { ok: true, message: `Saved ${r.saved} values (${r.metrics.join(", ")}).` } : { error: "No known health metrics in this file." };
  } catch {
    return { error: "This is not a valid JSON file." };
  }
}
