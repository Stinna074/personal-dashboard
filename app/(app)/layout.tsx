import { cookies } from "next/headers";
import { Rail } from "@/components/shell/rail";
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
    <div className="min-h-dvh md:flex">
      <Rail name={name} place={place} theme={theme} />
      {/* No max width: on an ultrawide screen the pages use the full width. */}
      <main className="min-w-0 flex-1 px-4 pt-6 pb-24 md:px-8 md:pt-8 uw:px-12 uw:pt-10">{children}</main>
      <QuickAdd />
      <Assistant configured={aiConfigured()} />
    </div>
  );
}
