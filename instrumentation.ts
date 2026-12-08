// Runs once when the dashboard server starts.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startBackups } = await import("./lib/backup");
    startBackups();
    const { startReminders } = await import("./lib/reminders");
    startReminders();
  }
}
