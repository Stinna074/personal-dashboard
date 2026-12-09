import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";
import { EXPORT_NAMES, exportAll, exportCsv, type ExportTable } from "@/lib/export";
import { todayKey } from "@/lib/dates";

// "Export my data": everything as one JSON file, or one table as a CSV file (opens in Excel).
export async function GET(request: Request) {
  if (!(await isValidSessionToken((await cookies()).get(SESSION_COOKIE)?.value))) {
    return new Response("Not logged in", { status: 401 });
  }
  const url = new URL(request.url);
  const day = todayKey().split("-").reverse().join("-");
  const table = url.searchParams.get("table") as ExportTable | null;
  if (url.searchParams.get("format") === "csv") {
    if (!table || !EXPORT_NAMES.includes(table)) return new Response("Unknown table", { status: 400 });
    const csv = await exportCsv(table);
    return new Response("﻿" + csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="dashboard-${table}-${day}.csv"`, "Cache-Control": "no-store" },
    });
  }
  const json = JSON.stringify(await exportAll(), null, 2);
  return new Response(json, {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="dashboard-export-${day}.json"`, "Cache-Control": "no-store" },
  });
}
