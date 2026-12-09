import { Dumbbell, Flame, Lightbulb, Moon, Smile } from "lucide-react";
import { Card } from "@/components/ui";
import type { Insight } from "@/lib/insights";

const ICON = { sleep: Moon, habits: Flame, workout: Dumbbell, mood: Smile };

export function InsightsCard({ insights, window, minDays, className = "" }: { insights: Insight[]; window: number; minDays: number; className?: string }) {
  return (
    <Card
      className={className}
      title={
        <>
          <Lightbulb size={16} /> Insights across areas
        </>
      }
      subtitle={`Last ${window} days. Patterns, not proof.`}
    >
      {insights.length === 0 ? (
        <p className="text-sm text-muted">
          Not enough data yet. An insight appears once there are at least {minDays} days on both sides, for example {minDays} trading days after a good night and {minDays} after a short one.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-3">
          {insights.map((i) => {
            const Icon = ICON[i.area];
            return (
              <li key={i.id} className="rounded-2xl bg-card-hover p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-muted">
                  <Icon size={14} /> {i.title}
                </div>
                <p className="mt-2 text-sm">{i.text}</p>
                <p className="mt-1 text-xs text-muted">{i.detail}</p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
