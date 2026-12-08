import Link from "next/link";
import { Clapperboard, Eye, ExternalLink, Heart, MessageCircle, Repeat2, UserPlus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { todayKey, formatDay } from "@/lib/dates";
import { ContentBoard } from "@/components/business/content-board";
import { compact, getSocialStats, type SocialStats } from "@/lib/social/stats";
import { Card, EmptyState, PageHeader, WidePage } from "@/components/ui";
import { StatCard } from "@/components/stat-card";
import { LineChart } from "@/components/charts/line-chart";
import { SocialImport, SocialLogForm } from "@/components/social/social-ui";

const RANGES = { "7": "7 days", "28": "28 days", "90": "90 days" } as const;
const NAME = { tiktok: "TikTok", linkedin: "LinkedIn" } as const;

export default async function SocialPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const params = await searchParams;
  const range = (params.range && params.range in RANGES ? params.range : "28") as keyof typeof RANGES;
  const days = Number(range);
  const today = todayKey();
  const [tiktok, linkedin, accounts, items] = await Promise.all([
    getSocialStats("tiktok", today, days),
    getSocialStats("linkedin", today, days),
    db.contentAccount.findMany({ orderBy: { name: "asc" } }),
    db.contentItem.findMany({ orderBy: [{ plannedDay: "asc" }, { createdAt: "asc" }] }),
  ]);
  const postedThisMonth = items.filter((i) => i.postedDay?.startsWith(today.slice(0, 7))).length;
  const pipeline = items.filter((i) => i.stage !== "posted");

  const trend = (s: SocialStats) => (s.viewsPrev ? (s.views >= s.viewsPrev ? "up" : "down") : undefined);
  const trendLabel = (s: SocialStats) => (s.viewsPrev ? `${Math.round(((s.views - s.viewsPrev) / s.viewsPrev) * 100)}% vs previous` : undefined);
  const followerNote = (s: SocialStats) =>
    s.followersChange === null ? (s.lastDay ? `Last update ${formatDay(s.lastDay)}` : "No data yet") : `${s.followersChange >= 0 ? "+" : ""}${s.followersChange.toLocaleString("nl-NL")} in ${RANGES[range]}`;

  return (
    <WidePage
      aside={
        <>
          <PageHeader
            title="Social"
            subtitle={`TikTok content board, TikTok and LinkedIn analytics · last ${RANGES[range]}`}
            actions={
              <div className="glass flex items-center gap-1 rounded-full p-1">
                {Object.entries(RANGES).map(([k, v]) => (
                  <Link key={k} href={`/social?range=${k}`} className={`rounded-full px-3 py-1 text-sm ${k === range ? "bg-brand font-medium" : "text-muted hover:text-fg"}`}>
                    {v}
                  </Link>
                ))}
              </div>
            }
          />
          {!tiktok.hasData && !linkedin.hasData ? (
            <EmptyState
              icon={<Users size={24} />}
              title="Bring in your TikTok and LinkedIn numbers"
              text="Import the export file from TikTok Studio or LinkedIn analytics, or type today's followers and views by hand. The forms are further down this page."
              action={
                <a href="#import" className="bg-brand inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium">
                  Go to import
                </a>
              }
            />
          ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4 uw:gap-8">
            <StatCard
              icon={<Users size={16} />}
              highlight
              title="TikTok followers"
              value={compact(tiktok.followers)}
              note={followerNote(tiktok)}
              chart={tiktok.followersPerDay.length > 1 ? { kind: "area", color: "var(--c1)", unit: "", points: tiktok.followersPerDay } : undefined}
            />
            <StatCard
              icon={<Eye size={16} />}
              title="TikTok video views"
              value={compact(tiktok.views)}
              note={tiktok.engagementRate !== null ? `Engagement ${tiktok.engagementRate.toFixed(1).replace(".", ",")}%` : "Likes, comments and shares per view"}
              trend={trend(tiktok)}
              trendLabel={trendLabel(tiktok)}
              chart={{ kind: "bar", color: "var(--c1)", unit: " views", points: tiktok.viewsPerDay.slice(-14) }}
            />
            <StatCard
              icon={<Users size={16} />}
              title="LinkedIn followers"
              value={compact(linkedin.followers)}
              note={followerNote(linkedin)}
              chart={linkedin.followersPerDay.length > 1 ? { kind: "area", color: "var(--c2)", unit: "", points: linkedin.followersPerDay } : undefined}
            />
            <StatCard
              icon={<Eye size={16} />}
              title="LinkedIn impressions"
              value={compact(linkedin.views)}
              note={linkedin.engagementRate !== null ? `Engagement ${linkedin.engagementRate.toFixed(1).replace(".", ",")}%` : "Reactions, comments and reposts per impression"}
              trend={trend(linkedin)}
              trendLabel={trendLabel(linkedin)}
              chart={{ kind: "bar", color: "var(--c2)", unit: " impressions", points: linkedin.viewsPerDay.slice(-14) }}
            />
          </div>
          )}
        </>
      }
    >
      <Card
        className="xl:col-span-12 uw:col-span-8"
        title={<><Clapperboard size={16} /> TikTok content board</>}
        subtitle={`${postedThisMonth} posted this month · ${pipeline.length} in the pipeline (${pipeline.filter((i) => i.stage === "idea").length} ideas, ${pipeline.filter((i) => i.stage === "script").length} scripts, ${pipeline.filter((i) => i.stage === "filmed").length} filmed)`}
        action={<span className="text-xs text-muted max-md:hidden">Plan, film, post, then see how it did below</span>}
      >
        <ContentBoard
          today={today}
          accounts={accounts.map((a) => ({ id: a.id, name: a.name, handle: a.handle }))}
          items={items.map((i) => ({ id: i.id, title: i.title, accountId: i.accountId, stage: i.stage as "idea", script: i.script, plannedDay: i.plannedDay, postedDay: i.postedDay }))}
        />
      </Card>

      {(tiktok.hasData || linkedin.hasData) && (
        <>
          <PlatformCard s={tiktok} color="var(--c1)" range={RANGES[range]} className="xl:col-span-6 uw:col-span-4" />
          <PlatformCard s={linkedin} color="var(--c2)" range={RANGES[range]} className="xl:col-span-6 uw:col-span-4" />
        </>
      )}

      <div id="import" className="scroll-mt-6 space-y-6 xl:col-span-12 xl:grid xl:grid-cols-2 xl:gap-6 xl:space-y-0 uw:col-span-4 uw:block uw:space-y-8">
        <Card title="Import analytics" subtitle="From the export files of each app">
          <SocialImport />
        </Card>
        <Card title="Log numbers by hand" subtitle="Empty fields stay as they were">
          <SocialLogForm today={today} />
        </Card>
      </div>

      {(tiktok.hasData || linkedin.hasData) && (
        <>
          <TopPosts s={tiktok} className="xl:col-span-6 uw:col-span-6" />
          <TopPosts s={linkedin} className="xl:col-span-6 uw:col-span-6" />
        </>
      )}
    </WidePage>
  );
}

function PlatformCard({ s, color, range, className }: { s: SocialStats; color: string; range: string; className: string }) {
  const name = NAME[s.platform];
  return (
    <Card
      className={className}
      title={name}
      subtitle={s.lastDay ? `Data up to ${formatDay(s.lastDay)}` : "No data yet"}
      action={<span className="rounded-full bg-card-hover px-2.5 py-0.5 text-xs font-medium">{range}</span>}
    >
      {s.hasData ? (
        <>
          <div className="mb-1 text-xs font-medium text-muted">{s.platform === "tiktok" ? "Video views per day" : "Impressions per day"}</div>
          <LineChart points={s.viewsPerDay} color={color} unit="number" ariaLabel={`${name} views per day`} />
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Metric icon={<Heart size={14} />} label={s.platform === "tiktok" ? "Likes" : "Reactions"} value={compact(s.likes)} />
            <Metric icon={<MessageCircle size={14} />} label="Comments" value={compact(s.comments)} />
            <Metric icon={<Repeat2 size={14} />} label={s.platform === "tiktok" ? "Shares" : "Reposts"} value={compact(s.shares)} />
            <Metric icon={<UserPlus size={14} />} label="New followers" value={s.followersChange === null ? "–" : `${s.followersChange >= 0 ? "+" : ""}${compact(s.followersChange)}`} />
            <Metric icon={<Eye size={14} />} label="Profile views" value={compact(s.profileViews)} />
            <Metric
              icon={<Heart size={14} />}
              label="Engagement rate"
              value={s.engagementRate === null ? "–" : `${s.engagementRate.toFixed(1).replace(".", ",")}%`}
            />
          </dl>
        </>
      ) : (
        <p className="text-sm text-muted">
          No {name} numbers yet. Import an export file or type today&apos;s numbers in the forms on this page.
        </p>
      )}
    </Card>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card-hover px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-xs text-muted">
        {icon} {label}
      </dt>
      <dd className="figure mt-1 text-xl">{value}</dd>
    </div>
  );
}

function TopPosts({ s, className }: { s: SocialStats; className: string }) {
  const name = NAME[s.platform];
  return (
    <Card className={className} title={`Top ${name} ${s.platform === "tiktok" ? "videos" : "posts"}`} subtitle={`By ${s.platform === "tiktok" ? "views" : "impressions"}, all time`}>
      {s.topPosts.length === 0 ? (
        <p className="text-sm text-muted">Posts appear here after you import a {s.platform === "tiktok" ? "TikTok Studio content" : "LinkedIn"} export.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="pb-2 font-medium">{s.platform === "tiktok" ? "Video" : "Post"}</th>
                <th className="pb-2 text-right font-medium">{s.platform === "tiktok" ? "Views" : "Impr."}</th>
                <th className="pb-2 text-right font-medium">{s.platform === "tiktok" ? "Likes" : "React."}</th>
                <th className="pb-2 text-right font-medium">Comm.</th>
                <th className="pb-2 text-right font-medium">{s.platform === "tiktok" ? "Shares" : "Reposts"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {s.topPosts.map((p) => (
                <tr key={p.id}>
                  <td className="max-w-0 py-2 pr-3">
                    <div className="truncate font-medium">
                      {p.url ? (
                        <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-accent">
                          {p.title} <ExternalLink size={12} className="shrink-0 text-muted" />
                        </a>
                      ) : (
                        p.title
                      )}
                    </div>
                    {p.postedDay && <div className="text-xs text-muted">{formatDay(p.postedDay)}</div>}
                  </td>
                  <td className="py-2 text-right tabular-nums">{compact(p.views)}</td>
                  <td className="py-2 text-right tabular-nums">{compact(p.likes)}</td>
                  <td className="py-2 text-right tabular-nums">{compact(p.comments)}</td>
                  <td className="py-2 text-right tabular-nums">{compact(p.shares)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
