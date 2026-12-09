import "server-only";
import { db } from "@/lib/db";
import { aiModel, ai, aiErrorMessage, fallbackParams, textOf } from "@/lib/ai/client";
import { readDaySnapshot } from "@/lib/ai/data";
import { userProfile } from "@/lib/ai/profile";

const running = new Map<string, Promise<{ brief?: string; error?: string }>>();

/** Returns today's stored brief, or writes one (once per day) and stores it. */
export async function getMorningBrief(day: string, { force = false } = {}): Promise<{ brief?: string; error?: string }> {
  if (!force) {
    const note = await db.dailyNote.findUnique({ where: { day } });
    if (note?.morningBrief) return { brief: note.morningBrief };
  }
  const key = `${day}:${force}`;
  const existing = running.get(key);
  if (existing) return existing;
  const job = writeBrief(day).finally(() => running.delete(key));
  running.set(key, job);
  return job;
}

async function writeBrief(day: string): Promise<{ brief?: string; error?: string }> {
  try {
    const snapshot = await readDaySnapshot(day);
    const { name, context } = userProfile();
    const reply = await ai().beta.messages.create({
      model: aiModel(),
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "low" },
      ...fallbackParams(),
      system: `You write ${name}'s morning brief for their personal dashboard, where they track their day, habits, people, money and goals.${context ? `\n${context}` : ""}

Write 4 to 6 short bullet points ("- " at the start), at most 110 words in total, in plain warm English:
- what is on the calendar and the most important tasks or the focus for today,
- birthdays or life admin dates coming up, if the data has them,
- trading, only if the data has trading accounts: the risk room left (distance to the max loss limit), red-folder USD news today with local times, and one process reminder based on recent mistakes in the journal,
- one habit or sleep nudge based on the data,
- a key result that needs attention, if any.
Use **bold** for times and the single most important item. Dates as dd-mm-yyyy, 24-hour times. Trading money in US dollars. Never give financial or medical advice. Only use facts from the data; skip a bullet when there is no data for it. No greeting line, no headings, no sign-off.`,
      messages: [{ role: "user", content: `Today's data (JSON):\n${JSON.stringify(snapshot)}` }],
    });
    if (reply.stop_reason === "refusal") return { error: "Claude could not write a brief today." };
    const brief = textOf(reply.content);
    if (!brief) return { error: "Claude returned an empty brief." };
    await db.dailyNote.upsert({ where: { day }, create: { day, morningBrief: brief }, update: { morningBrief: brief } });
    return { brief };
  } catch (err) {
    return { error: aiErrorMessage(err) };
  }
}
