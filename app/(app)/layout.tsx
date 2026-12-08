import { cookies } from "next/headers";
import { reviewAnswered } from "@/lib/review-types";
import { Rail } from "@/components/shell/rail";
import { QuickAdd } from "@/components/shell/quick-add";
import { SearchDialog } from "@/components/shell/search-dialog";
import { Assistant } from "@/components/assistant/assistant";
import { aiConfigured } from "@/lib/ai/client";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { defaultReviewWeek } from "@/lib/review";
import { cfg, ensureConfig } from "@/lib/config";

// All pages behind the password show live data, so never cache them as static pages.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await ensureConfig();
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  const name = cfg("USER_NAME") ?? "Stijn";
  const place = cfg("WEATHER_PLACE") ?? "Hengelo";

  // Small counters next to menu items.
  const today = todayKey();
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const [openTasks, inbox, review] = await Promise.all([
    db.task.count({ where: { day: today, done: false } }),
    db.inboxItem.count({ where: { processed: false } }),
    db.weeklyReview.findUnique({ where: { weekStart: defaultReviewWeek(today) }, select: { answers: true } }),
  ]);
  const reviewDue = !reviewAnswered(review?.answers) && (weekday === 0 || weekday === 1) ? 1 : 0;

  return (
    <div className="min-h-dvh md:flex">
      <Rail name={name} place={place} theme={theme} badges={{ tasks: openTasks, inbox, review: reviewDue }} />
      {/* The glass cards sit straight on the blurred background, with no panel around them, so a card is never a box inside a box. No max width: on an ultrawide screen the pages use the full width. */}
      <div className="min-w-0 flex-1 md:py-3 md:pr-3 uw:py-4 uw:pr-4">
        <main className="min-h-[calc(100dvh-1.5rem)] px-4 pt-6 pb-24 md:px-6 md:pt-5 uw:px-8 uw:pt-6">
          {children}
        </main>
      </div>
      <QuickAdd />
      <SearchDialog />
      <Assistant configured={aiConfigured()} />
    </div>
  );
}
