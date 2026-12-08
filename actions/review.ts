"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { generateReview } from "@/lib/review";
import type { ReviewAnswer } from "@/lib/review-types";

const isWeek = (w: string) => /^\d{4}-\d{2}-\d{2}$/.test(w);

export async function generateReviewAction(week: string) {
  if (!isWeek(week)) return { error: "Invalid week." };
  const result = await generateReview(week);
  revalidatePath("/review");
  revalidatePath("/");
  return result;
}

export async function saveReviewAnswers(week: string, answers: ReviewAnswer[]) {
  if (!isWeek(week)) return { error: "Invalid week." };
  const clean = answers.slice(0, 3).map((a) => ({ question: String(a.question).slice(0, 300), answer: String(a.answer ?? "").slice(0, 5000) }));
  await db.weeklyReview.update({ where: { weekStart: week }, data: { answers: JSON.stringify(clean) } });
  revalidatePath("/review");
  revalidatePath("/", "layout");
  return { ok: true };
}
