import { redirect } from "next/navigation";
import { ensureConfig } from "@/lib/config";
import { needsOnboarding } from "@/lib/onboarding";
import { hasDemoData } from "@/lib/demo";
import { Wizard } from "@/components/welcome/wizard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  await ensureConfig();
  if (!(await needsOnboarding())) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-4 py-10">
      <Wizard hasExamples={await hasDemoData()} />
    </main>
  );
}
