import { readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";
import { copyDatabase } from "@/lib/backup";
import { TIME_ZONE } from "@/lib/dates";

// "Download backup": a fresh copy of the whole database, straight to your browser.
export async function GET() {
  if (!(await isValidSessionToken((await cookies()).get(SESSION_COOKIE)?.value))) {
    return new Response("Not logged in", { status: 401 });
  }
  const day = new Intl.DateTimeFormat("nl-NL", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric" })
    .format(new Date())
    .replace(/\//g, "-");
  const tmp = path.join(os.tmpdir(), `dashboard-download-${Date.now()}.db`);
  try {
    await copyDatabase(tmp);
    const data = await readFile(tmp);
    return new Response(data, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="dashboard-backup-${day}.db"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(`Backup failed: ${err instanceof Error ? err.message : String(err)}`, { status: 500 });
  } finally {
    await rm(tmp, { force: true });
  }
}
