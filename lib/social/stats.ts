import "server-only";
import { db } from "@/lib/db";
import { addDays, shortDayLabel } from "@/lib/dates";

export type SocialStats = {
  platform: "tiktok" | "linkedin";
  hasData: boolean;
  lastDay: string | null;
  followers: number | null;
  followersChange: number | null; // over the range
  views: number;
  viewsPrev: number; // the range before, for the trend
  likes: number;
  comments: number;
  shares: number;
  profileViews: number;
  engagementRate: number | null; // (likes + comments + shares) / views, in %
  viewsPerDay: { label: string; value: number }[];
  followersPerDay: { label: string; value: number }[];
  topPosts: { id: string; title: string; url: string | null; postedDay: string | null; views: number; likes: number; comments: number; shares: number }[];
};

const sum = (rows: { [k: string]: unknown }[], k: string) => rows.reduce((s, r) => s + ((r[k] as number | null) ?? 0), 0);

export async function getSocialStats(platform: "tiktok" | "linkedin", today: string, days: number): Promise<SocialStats> {
  const from = addDays(today, -(days - 1));
  const prevFrom = addDays(from, -days);
  const [rows, prev, latest, posts] = await Promise.all([
    db.socialDaily.findMany({ where: { platform, day: { gte: from, lte: today } }, orderBy: { day: "asc" } }),
    db.socialDaily.findMany({ where: { platform, day: { gte: prevFrom, lt: from } } }),
    db.socialDaily.findFirst({ where: { platform, followers: { not: null } }, orderBy: { day: "desc" } }),
    db.socialPost.findMany({ where: { platform }, orderBy: { views: "desc" }, take: 8 }),
  ]);
  const firstWithFollowers = rows.find((r) => r.followers !== null);
  const views = sum(rows, "views");
  const likes = sum(rows, "likes");
  const comments = sum(rows, "comments");
  const shares = sum(rows, "shares");

  // One point per day in the range, zero where nothing was logged.
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const viewsPerDay = Array.from({ length: days }, (_, i) => {
    const d = addDays(from, i);
    return { label: shortDayLabel(d), value: byDay.get(d)?.views ?? 0 };
  });
  const followersPerDay = rows.filter((r) => r.followers !== null).map((r) => ({ label: shortDayLabel(r.day), value: r.followers! }));

  const anyData = (await db.socialDaily.count({ where: { platform } })) > 0 || posts.length > 0;
  return {
    platform,
    hasData: anyData,
    lastDay: (await db.socialDaily.findFirst({ where: { platform }, orderBy: { day: "desc" }, select: { day: true } }))?.day ?? null,
    followers: latest?.followers ?? null,
    followersChange: latest && firstWithFollowers && firstWithFollowers.day !== latest.day ? latest.followers! - firstWithFollowers.followers! : null,
    views,
    viewsPrev: sum(prev, "views"),
    likes,
    comments,
    shares,
    profileViews: sum(rows, "profileViews"),
    engagementRate: views ? ((likes + comments + shares) / views) * 100 : null,
    viewsPerDay,
    followersPerDay,
    topPosts: posts.map((p) => ({ id: p.id, title: p.title, url: p.url, postedDay: p.postedDay, views: p.views, likes: p.likes, comments: p.comments, shares: p.shares })),
  };
}

/** 12.345 / 1,2K style for big counts. */
export function compact(n: number | null | undefined) {
  if (n === null || n === undefined) return "–";
  if (Math.abs(n) >= 10_000) return new Intl.NumberFormat("nl-NL", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  return n.toLocaleString("nl-NL");
}
