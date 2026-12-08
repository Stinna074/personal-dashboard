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

// All pages behind the password show live data, so never cache them as static pages.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  const name = process.env.USER_NAME ?? "Stijn";
  const place = process.env.WEATHER_PLACE ?? "Hengelo";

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
      {/* Content sits in one large glass panel. No max width: on an ultrawide screen the pages use the full width. */}
      <div className="min-w-0 flex-1 md:py-3 md:pr-3 uw:py-4 uw:pr-4">
        <main className="glass card-shadow min-h-[calc(100dvh-1.5rem)] px-4 pt-6 pb-24 max-md:border-0 max-md:bg-transparent max-md:backdrop-blur-none md:rounded-[2rem] md:bg-panel md:px-8 md:pt-8 uw:px-10 uw:pt-10">
          {children}
        </main>
      </div>
      <QuickAdd />
      <SearchDialog />
      <Assistant configured={aiConfigured()} />
    </div>
  );
}
