// Birthdays and keeping in touch. Pure helpers, safe to use on the server and in the browser.
import { addDays } from "@/lib/dates";

export type PersonLike = {
  id: string;
  name: string;
  relation: string | null;
  birthMonth: number | null;
  birthDay: number | null;
  birthYear: number | null;
  contactEvery: number | null;
  lastContact: string | null;
};

export const RELATIONS = [
  { value: "family", label: "Family" },
  { value: "partner", label: "Partner" },
  { value: "friend", label: "Friend" },
  { value: "colleague", label: "Colleague" },
  { value: "other", label: "Other" },
];

export const CONTACT_EVERY = [
  { value: 7, label: "Every week" },
  { value: 14, label: "Every 2 weeks" },
  { value: 30, label: "Every month" },
  { value: 90, label: "Every 3 months" },
  { value: 182, label: "Every 6 months" },
  { value: 365, label: "Every year" },
];

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

/** The next birthday on or after today. 29 February is celebrated on 28 February in other years. */
export function nextBirthday(p: PersonLike, today: string): { day: string; inDays: number; turns: number | null } | null {
  if (!p.birthMonth || !p.birthDay) return null;
  const year = Number(today.slice(0, 4));
  const make = (y: number) => {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const d = p.birthMonth === 2 && p.birthDay === 29 && !leap ? 28 : p.birthDay!;
    return `${y}-${String(p.birthMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };
  let day = make(year);
  if (day < today) day = make(year + 1);
  const turns = p.birthYear ? Number(day.slice(0, 4)) - p.birthYear : null;
  return { day, inDays: daysBetween(today, day), turns };
}

/** How many days you are past "keep in touch every X days". 0 = due today. Null = not due. */
export function contactOverdue(p: PersonLike, today: string): number | null {
  if (!p.contactEvery) return null;
  if (!p.lastContact) return 0;
  const due = addDays(p.lastContact, p.contactEvery);
  return due <= today ? daysBetween(due, today) : null;
}

export function birthdayLabel(p: PersonLike) {
  if (!p.birthMonth || !p.birthDay) return "";
  return `${p.birthDay} ${MONTHS[p.birthMonth - 1]}${p.birthYear ? ` ${p.birthYear}` : ""}`;
}

export function inDaysLabel(n: number) {
  return n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
}

export function agoLabel(day: string | null, today: string) {
  if (!day) return "never";
  const n = daysBetween(day, today);
  return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 60 ? `${n} days ago` : `${Math.round(n / 30)} months ago`;
}
