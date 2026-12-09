"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

function refresh() {
  revalidatePath("/people");
  revalidatePath("/");
}

const int = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

export async function savePerson(input: {
  id?: string;
  name: string;
  relation?: string;
  birthDay?: number | string | null;
  birthMonth?: number | string | null;
  birthYear?: number | string | null;
  contactEvery?: number | string | null;
  lastContact?: string | null;
  notes?: string;
}) {
  const name = input.name.trim().slice(0, 80);
  if (!name) return { error: "Fill in a name." };
  const birthDay = int(input.birthDay, 1, 31);
  const birthMonth = int(input.birthMonth, 1, 12);
  if ((birthDay === null) !== (birthMonth === null)) return { error: "Pick both the day and the month of the birthday, or neither." };
  if (birthDay && birthMonth) {
    const max = new Date(Date.UTC(2024, birthMonth, 0)).getUTCDate(); // 2024 is a leap year, so 29 February is allowed
    if (birthDay > max) return { error: "That day does not exist in that month." };
  }
  const thisYear = Number(todayKey().slice(0, 4));
  const birthYear = int(input.birthYear, 1900, thisYear);
  const lastContact = input.lastContact && /^\d{4}-\d{2}-\d{2}$/.test(input.lastContact) ? input.lastContact : null;
  const data = {
    name,
    relation: input.relation?.trim().slice(0, 30) || null,
    birthDay,
    birthMonth,
    birthYear: birthDay ? birthYear : null,
    contactEvery: int(input.contactEvery, 1, 3650),
    lastContact,
    notes: input.notes?.trim().slice(0, 2000) || null,
  };
  if (input.id) await db.person.update({ where: { id: input.id }, data });
  else await db.person.create({ data });
  refresh();
  return { ok: true };
}

export async function deletePerson(id: string) {
  await db.person.delete({ where: { id } }).catch(() => null);
  refresh();
}

/** "We talked today": resets the keep-in-touch clock. */
export async function markContacted(id: string) {
  await db.person.update({ where: { id }, data: { lastContact: todayKey() } }).catch(() => null);
  refresh();
}
