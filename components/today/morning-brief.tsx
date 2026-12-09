import { getMorningBrief } from "@/lib/ai/brief";
import { aiConfigured } from "@/lib/ai/client";
import { RichText } from "@/components/rich-text";
import { RegenerateBrief } from "@/components/today/regenerate-brief";
import Link from "next/link";

export async function MorningBrief({ today }: { today: string }) {
  if (!aiConfigured()) {
    return (
      <p className="text-sm text-muted">
        Add your Claude API key on the <Link href="/settings#connections" className="underline underline-offset-2 hover:text-accent">Settings page</Link> and Claude writes a short brief of your day here every morning.
      </p>
    );
  }
  const { brief, error } = await getMorningBrief(today);
  return (
    <div className="space-y-3">
      {brief ? <RichText text={brief} ai /> : <p className="text-sm text-danger">{error}</p>}
      <RegenerateBrief label={brief ? "Refresh" : "Try again"} />
    </div>
  );
}
