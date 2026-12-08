// Shared between the server and the Settings page.

export type ReminderId = "habits" | "trading" | "review";

export type ReminderSettings = {
  habits: { on: boolean; time: string }; // daily habits still open in the evening
  trading: { on: boolean; time: string }; // weekdays: no trade logged today
  review: { on: boolean; time: string }; // Sunday: weekly review not answered yet
  push: boolean; // also send to the phone with ntfy
  ntfyServer: string; // usually https://ntfy.sh
  ntfyTopic: string; // a long random name only you know
  openUrl: string; // optional link the phone opens when you tap the notification
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  habits: { on: true, time: "21:00" },
  trading: { on: true, time: "22:15" },
  review: { on: true, time: "18:00" },
  push: false,
  ntfyServer: "https://ntfy.sh",
  ntfyTopic: "",
  openUrl: "",
};

export const REMINDER_LABELS: Record<ReminderId, { title: string; when: string }> = {
  habits: { title: "Habits still open", when: "Every evening, when a daily habit isn't ticked off" },
  trading: { title: "Log today's session", when: "Monday to Friday, when no trade is logged that day" },
  review: { title: "Weekly review", when: "Sunday, when the review isn't answered yet" },
};

export type ActiveReminder = { id: ReminderId; title: string; text: string; href: string };
