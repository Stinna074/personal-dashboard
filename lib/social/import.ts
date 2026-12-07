import "server-only";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

/*
 * Reads analytics exports and saves them as daily numbers and posts.
 *
 * - TikTok: TikTok Studio on a computer > Analytics > Download data (CSV files such as
 *   Overview, FollowerHistory and Content). One file per upload, or several at once.
 * - LinkedIn: your profile > Analytics > Post impressions or Followers > Export (.xlsx).
 *
 * Column names differ between exports and change over time, so columns are matched
 * loosely by name. Unknown columns are ignored.
 */

export type Platform = "tiktok" | "linkedin";
type Row = Record<string, string>;
type Table = { name: string; rows: Row[] };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Daily columns: field -> possible header names (normalised).
const DAILY: Record<string, string[]> = {
  followers: ["followers", "totalfollowers", "followercount", "followerstotal"],
  newFollowers: ["newfollowers", "differenceinfollowers", "followersgained", "netfollowers", "organicfollowers"],
  views: ["videoviews", "views", "impressions", "impressionsorganic", "totalviews", "postviews"],
  reach: ["membersreached", "reach", "uniqueviewers", "reached"],
  profileViews: ["profileviews", "profileviewers"],
  likes: ["likes", "reactions", "totallikes"],
  comments: ["comments", "totalcomments"],
  shares: ["shares", "reposts", "totalshares"],
  engagements: ["engagements", "engagement", "totalengagements"],
};

const POST: Record<string, string[]> = {
  title: ["videotitle", "title", "posttitle", "postcontent", "caption", "description"],
  url: ["videolink", "posturl", "link", "url", "postlink"],
  postedDay: ["posttime", "postpublishdate", "publishdate", "postdate", "datepublished", "created"],
  views: ["totalviews", "videoviews", "views", "impressions"],
  likes: ["totallikes", "likes", "reactions"],
  comments: ["totalcomments", "comments"],
  shares: ["totalshares", "shares", "reposts"],
  saves: ["totalsaves", "saves", "favorites", "addtofavorites"],
};

function pick(row: Row, names: string[]): string | undefined {
  for (const n of names) {
    const v = row[n];
    if (v !== undefined && v !== "") return v;
  }
  return undefined;
}

function toInt(v: string | undefined): number | undefined {
  if (v === undefined) return undefined;
  let s = v.trim().replace(/\s/g, "");
  if (!s || s === "-") return undefined;
  // 1.2K / 3,4M style
  const m = s.match(/^([\d.,]+)([kKmM])$/);
  if (m) {
    const n = parseFloat(m[1].replace(",", "."));
    return Math.round(n * (m[2].toLowerCase() === "k" ? 1_000 : 1_000_000));
  }
  s = s.replace(/[.,](?=\d{3}(\D|$))/g, ""); // thousands separators
  s = s.replace(",", ".");
  const n = Number(s.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? Math.round(n) : undefined;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTHS_NL = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");

/** Turns the many date styles in exports into YYYY-MM-DD. */
export function parseDay(v: string | undefined, today = todayKey()): string | undefined {
  if (!v) return undefined;
  const s = v.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) {
    // LinkedIn uses month/day/year; dashes or dots are day-month-year.
    const [a, b] = [Number(m[1]), Number(m[2])];
    const us = s.includes("/") && a <= 12;
    const [mo, d] = us ? [a, b] : [b, a];
    return `${m[3]}-${pad(mo)}-${pad(d)}`;
  }
  // "December 7", "7 December 2026", "Dec 7, 2026", "7 dec."
  const words = s.toLowerCase().replace(/[,.]/g, " ").split(/\s+/).filter(Boolean);
  let month = -1;
  let day: number | undefined;
  let year: number | undefined;
  for (const w of words) {
    const i3 = w.slice(0, 3);
    const mi = MONTHS.indexOf(i3) >= 0 ? MONTHS.indexOf(i3) : MONTHS_NL.indexOf(i3);
    if (mi >= 0 && month < 0) month = mi;
    else if (/^\d{4}$/.test(w)) year = Number(w);
    else if (/^\d{1,2}$/.test(w)) day = Number(w);
  }
  if (month >= 0 && day) {
    if (!year) {
      // No year in the export: use the most recent date that is not in the future.
      const [ty, tm, td] = today.split("-").map(Number);
      year = month + 1 > tm || (month + 1 === tm && day > td) ? ty - 1 : ty;
    }
    return `${year}-${pad(month + 1)}-${pad(day)}`;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return undefined;
}

function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  const delim = (text.split("\n")[0].match(/;/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      out.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    out.push(row);
  }
  return out.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Finds the header row (first row with a date or link column) and turns the rest into objects. */
function toTables(name: string, grid: string[][]): Table[] {
  const known = new Set([...Object.values(DAILY).flat(), ...Object.values(POST).flat(), "date"]);
  const headerIdx = grid.findIndex((r) => r.filter((c) => known.has(norm(c))).length >= 2);
  if (headerIdx < 0) return [];
  const header = grid[headerIdx].map(norm);
  // LinkedIn puts two tables side by side (e.g. top posts by engagements and by impressions),
  // separated by an empty column. Split them.
  const groups: [number, number][] = [];
  let start = 0;
  for (let i = 0; i <= header.length; i++) {
    if (i === header.length || header[i] === "") {
      if (i > start) groups.push([start, i]);
      start = i + 1;
    }
  }
  return groups.map(([a, b]) => ({
    name,
    rows: grid.slice(headerIdx + 1).map((r) => {
      const o: Row = {};
      for (let i = a; i < b; i++) if (header[i]) o[header[i]] = (r[i] ?? "").toString().trim();
      return o;
    }),
  }));
}

async function readFile(file: File): Promise<Table[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as unknown as ArrayBuffer);
    const tables: Table[] = [];
    wb.eachSheet((sheet) => {
      const grid: string[][] = [];
      sheet.eachRow({ includeEmpty: false }, (row) => {
        const cells: string[] = [];
        row.eachCell({ includeEmpty: true }, (cell, col) => {
          const v = cell.value;
          let s = "";
          if (v instanceof Date) s = v.toISOString().slice(0, 10);
          else if (v && typeof v === "object" && "text" in v) s = String((v as { text: unknown }).text);
          else if (v && typeof v === "object" && "hyperlink" in v) s = String((v as { hyperlink: unknown }).hyperlink);
          else if (v && typeof v === "object" && "result" in v) s = String((v as { result: unknown }).result ?? "");
          else s = v === null || v === undefined ? "" : String(v);
          cells[col - 1] = s;
        });
        grid.push(Array.from(cells, (c) => c ?? ""));
      });
      tables.push(...toTables(sheet.name, grid));
    });
    return tables;
  }
  const text = (await file.text()).replace(/^﻿/, "");
  return toTables(file.name, parseCsv(text));
}

export type ImportResult = { days: number; posts: number; files: string[]; skipped: string[] };

export async function importSocialFiles(platform: Platform, files: File[]): Promise<ImportResult> {
  const result: ImportResult = { days: 0, posts: 0, files: [], skipped: [] };
  const daily = new Map<string, Record<string, number>>();

  for (const file of files) {
    const tables = await readFile(file);
    let used = false;
    for (const t of tables) {
      for (const row of t.rows) {
        const url = pick(row, POST.url);
        const title = pick(row, POST.title);
        const isPost = !!(url || (title && pick(row, POST.postedDay)));
        if (isPost) {
          const postedDay = parseDay(pick(row, POST.postedDay));
          const key = url ?? `${title}|${postedDay ?? ""}`;
          const nums = {
            views: toInt(pick(row, POST.views)),
            likes: toInt(pick(row, POST.likes)),
            comments: toInt(pick(row, POST.comments)),
            shares: toInt(pick(row, POST.shares)),
            saves: toInt(pick(row, POST.saves)),
          };
          const set = Object.fromEntries(Object.entries(nums).filter(([, v]) => v !== undefined)) as Record<string, number>;
          const existing = await db.socialPost.findUnique({ where: { platform_key: { platform, key } } });
          await db.socialPost.upsert({
            where: { platform_key: { platform, key } },
            create: { platform, key, url: url ?? null, title: title || url || "Post", postedDay: postedDay ?? null, ...set },
            // Two LinkedIn tables can list the same post with different numbers: keep the highest.
            update: {
              ...(title ? { title } : {}),
              ...(postedDay ? { postedDay } : {}),
              ...Object.fromEntries(Object.entries(set).map(([k, v]) => [k, Math.max(v, (existing as Record<string, unknown> | null)?.[k] as number ?? 0)])),
            },
          });
          result.posts++;
          used = true;
          continue;
        }
        const day = parseDay(row.date ?? row.day ?? row.time);
        if (!day) continue;
        const values: Record<string, number> = daily.get(day) ?? {};
        for (const [field, names] of Object.entries(DAILY)) {
          const v = toInt(pick(row, names));
          if (v !== undefined) values[field] = v;
        }
        if (Object.keys(values).length) {
          daily.set(day, values);
          used = true;
        }
      }
    }
    (used ? result.files : result.skipped).push(file.name);
  }

  for (const [day, values] of daily) {
    await db.socialDaily.upsert({
      where: { platform_day: { platform, day } },
      create: { platform, day, ...values },
      update: values,
    });
    result.days++;
  }
  // Fill in follower totals from the newest known total and the daily gains.
  await backfillFollowers(platform);
  return result;
}

/** Exports often give only daily follower gains. Work backwards from the latest total. */
async function backfillFollowers(platform: Platform) {
  const rows = await db.socialDaily.findMany({ where: { platform }, orderBy: { day: "desc" } });
  const anchor = rows.find((r) => r.followers !== null);
  if (!anchor) return;
  let total = anchor.followers!;
  let gainAfter = anchor.newFollowers ?? 0;
  for (const r of rows.filter((x) => x.day < anchor.day)) {
    if (r.followers !== null) total = r.followers;
    else {
      total = Math.max(total - gainAfter, 0);
      await db.socialDaily.update({ where: { id: r.id }, data: { followers: total } });
    }
    gainAfter = r.newFollowers ?? 0;
  }
}
