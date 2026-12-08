// Runs once when the dashboard server starts.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { loadConfig } = await import("./lib/config");
    await loadConfig().catch((e) => console.error("[config]", e));
    const { startBackups } = await import("./lib/backup");
    startBackups();
    const { startReminders } = await import("./lib/reminders");
    startReminders();
  }
}
