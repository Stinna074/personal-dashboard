// Life admin: dates that are easy to miss. Pure helpers, safe on the server and in the browser.

export type AdminLike = { id: string; title: string; category: string; dueDay: string; repeatMonths: number | null; remindDays: string; doneAt: Date | string | null };

export const ADMIN_CATEGORIES = [
  { value: "id", label: "ID and passport" },
  { value: "vehicle", label: "Car and transport" },
  { value: "insurance", label: "Insurance" },
  { value: "contract", label: "Contracts and subscriptions" },
  { value: "tax", label: "Taxes" },
  { value: "home", label: "Home" },
  { value: "health", label: "Health" },
  { value: "other", label: "Other" },
];

export const REPEAT_OPTIONS = [
  { value: 0, label: "Once" },
  { value: 1, label: "Every month" },
  { value: 3, label: "Every 3 months" },
  { value: 6, label: "Every 6 months" },
  { value: 12, label: "Every year" },
  { value: 24, label: "Every 2 years" },
  { value: 60, label: "Every 5 years" },
  { value: 120, label: "Every 10 years" },
];

export const REMIND_OPTIONS = [
  { value: "60,14", label: "60 and 14 days before" },
  { value: "30,7", label: "30 and 7 days before" },
  { value: "14,3", label: "14 and 3 days before" },
  { value: "7,1", label: "7 days and 1 day before" },
  { value: "1", label: "1 day before" },
];

/** Ideas shown on an empty page, so you know what belongs here. */
export const ADMIN_SUGGESTIONS = [
  { title: "Passport expires", category: "id", repeatMonths: 120, remindDays: "60,14" },
  { title: "ID card expires", category: "id", repeatMonths: 120, remindDays: "60,14" },
  { title: "Driving licence expires", category: "id", repeatMonths: 120, remindDays: "60,14" },
  { title: "Car inspection (APK)", category: "vehicle", repeatMonths: 12, remindDays: "30,7" },
  { title: "Health insurance: switch or keep", category: "insurance", repeatMonths: 12, remindDays: "30,7" },
  { title: "Tax return", category: "tax", repeatMonths: 12, remindDays: "30,7" },
  { title: "Energy contract ends", category: "contract", repeatMonths: 0, remindDays: "60,14" },
  { title: "Dentist check-up", category: "health", repeatMonths: 6, remindDays: "14,3" },
];

export function daysUntil(day: string, today: string) {
  return Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
}

export function remindList(remindDays: string): number[] {
  return remindDays
    .split(",")
    .map((n) => Number(n.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 365)
    .sort((a, b) => b - a);
}

export type AdminStatus = "done" | "overdue" | "soon" | "later";

/** soon = inside the first reminder window (e.g. 30 days before). */
export function adminStatus(item: AdminLike, today: string): AdminStatus {
  if (item.doneAt) return "done";
  const left = daysUntil(item.dueDay, today);
  if (left < 0) return "overdue";
  const first = remindList(item.remindDays)[0] ?? 30;
  return left <= first ? "soon" : "later";
}

/** Moves a due day forward by whole months, keeping the day of the month where possible. */
export function addMonthsToDay(day: string, months: number) {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export function dueLabel(day: string, today: string) {
  const n = daysUntil(day, today);
  if (n === 0) return "due today";
  if (n === 1) return "due tomorrow";
  if (n < 0) return `${-n} ${n === -1 ? "day" : "days"} overdue`;
  if (n < 60) return `in ${n} days`;
  const months = Math.round(n / 30.4);
  return months < 24 ? `in ${months} months` : `in ${Math.round(n / 365)} years`;
}
