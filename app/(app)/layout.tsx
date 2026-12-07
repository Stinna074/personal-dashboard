import { cookies } from "next/headers";
import { TopBar } from "@/components/shell/topbar";
import { QuickAdd } from "@/components/shell/quick-add";
import { Assistant } from "@/components/assistant/assistant";
import { aiConfigured } from "@/lib/ai/client";

// All pages behind the password show live data, so never cache them as static pages.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  const name = process.env.USER_NAME ?? "Stijn";
  const place = process.env.WEATHER_PLACE ?? "Hengelo";
  return (
    <div className="min-h-dvh">
      <TopBar name={name} subtitle={`${place} · Personal dashboard`} theme={theme} />
      <main className="mx-auto w-full max-w-[1400px] p-4 pb-24 md:p-6 md:pb-24">{children}</main>
      <QuickAdd />
      <Assistant configured={aiConfigured()} />
    </div>
  );
}
