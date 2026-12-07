import { cookies } from "next/headers";
import { Sidebar } from "@/components/shell/sidebar";
import { QuickAdd } from "@/components/shell/quick-add";

// All pages behind the password show live data, so never cache them as static pages.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <Sidebar theme={theme} />
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">{children}</main>
      <QuickAdd />
    </div>
  );
}
