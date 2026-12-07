import { getMorningBrief } from "@/lib/ai/brief";
import { aiConfigured } from "@/lib/ai/client";
import { RichText } from "@/components/rich-text";
import { RegenerateBrief } from "@/components/today/regenerate-brief";

export async function MorningBrief({ today }: { today: string }) {
  if (!aiConfigured()) {
    return (
      <p className="text-sm text-muted">
        Add <code className="rounded bg-accent-soft px-1">ANTHROPIC_API_KEY</code> to <code>.env.local</code> and Claude writes a short brief of your day here every morning.
      </p>
    );
  }
  const { brief, error } = await getMorningBrief(today);
  return (
    <div className="space-y-3">
      {brief ? <RichText text={brief} /> : <p className="text-sm text-danger">{error}</p>}
      <RegenerateBrief label={brief ? "Refresh" : "Try again"} />
    </div>
  );
}
