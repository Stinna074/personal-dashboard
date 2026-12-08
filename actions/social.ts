"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { importSocialFiles, type Platform } from "@/lib/social/import";

const isPlatform = (p: unknown): p is Platform => p === "tiktok" || p === "linkedin";

function refresh() {
  revalidatePath("/social");
  revalidatePath("/");
}

export async function importSocial(formData: FormData) {
  const platform = formData.get("platform");
  if (!isPlatform(platform)) return { error: "Pick TikTok or LinkedIn." };
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Choose one or more export files (.csv or .xlsx)." };
  if (files.some((f) => f.size > 10_000_000)) return { error: "A file is larger than 10 MB." };
  try {
    const r = await importSocialFiles(platform, files);
    refresh();
    if (!r.days && !r.posts) return { error: `No numbers found in ${files.map((f) => f.name).join(", ")}. Send the file to Claude so the importer can learn its layout.` };
    return {
      ok: true,
      message: `Imported ${r.days} days and ${r.posts} posts${r.skipped.length ? `. Nothing found in ${r.skipped.join(", ")}` : ""}.`,
    };
  } catch (e) {
    return { error: `Could not read the file: ${e instanceof Error ? e.message : "unknown error"}` };
  }
}

const int = (v: unknown) => {
  const s = String(v ?? "").trim().replace(/[.\s]/g, "");
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : undefined;
};

/** Typing in today's numbers by hand. Empty fields are left as they were. */
export async function logSocialDay(input: { platform: string; day: string; followers?: string; views?: string; likes?: string; comments?: string; shares?: string; profileViews?: string }) {
  if (!isPlatform(input.platform)) return { error: "Pick TikTok or LinkedIn." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day)) return { error: "Pick a date." };
  const data = Object.fromEntries(
    (["followers", "views", "likes", "comments", "shares", "profileViews"] as const).map((k) => [k, int(input[k])]).filter(([, v]) => v !== undefined),
  );
  if (!Object.keys(data).length) return { error: "Fill in at least one number." };
  await db.socialDaily.upsert({
    where: { platform_day: { platform: input.platform, day: input.day } },
    create: { platform: input.platform, day: input.day, ...data },
    update: data,
  });
  refresh();
  return { ok: true };
}

export async function clearSocial(platform: string) {
  if (!isPlatform(platform)) return;
  await db.socialDaily.deleteMany({ where: { platform } });
  await db.socialPost.deleteMany({ where: { platform } });
  refresh();
}
