import { getAgenda, type CalendarEvent } from "@/lib/calendar";
import { addDays, formatDayLong, nowMs } from "@/lib/dates";
import { MapPin } from "lucide-react";

export async function Agenda({ today }: { today: string }) {
  const result = await getAgenda(today, 2);

  if (result.status === "not-configured") {
    return (
      <p className="text-sm text-muted">
        Connect Apple Calendar by adding <code className="rounded bg-accent-soft px-1">ICLOUD_USERNAME</code> and{" "}
        <code className="rounded bg-accent-soft px-1">ICLOUD_APP_PASSWORD</code> to <code>.env.local</code>. The README explains how.
      </p>
    );
  }
  if (result.status === "error") {
    return <p className="text-sm text-danger">{result.message}</p>;
  }

  const tomorrow = addDays(today, 1);
  const todays = result.events.filter((e) => e.day === today);
  const tomorrows = result.events.filter((e) => e.day === tomorrow);
  const now = nowMs();

  return (
    <div className="space-y-4">
      <EventList events={todays} empty="Nothing in your calendar today." now={now} />
      <div>
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Tomorrow · {formatDayLong(tomorrow)}</h3>
        <EventList events={tomorrows} empty="Nothing planned tomorrow." now={now} dim />
      </div>
    </div>
  );
}

function EventList({ events, empty, now, dim }: { events: CalendarEvent[]; empty: string; now: number; dim?: boolean }) {
  if (events.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {events.map((e) => {
        const past = !e.allDay && new Date(e.end).getTime() < now;
        const live = !e.allDay && !past && new Date(e.start).getTime() <= now;
        return (
          <li
            key={e.id}
            className={`flex gap-3 rounded-xl px-3 py-2 ${live ? "bg-accent-soft" : "bg-card-hover/60"} ${past || dim ? "opacity-60" : ""}`}
          >
            <span className="mt-1 h-3 w-1 shrink-0 self-stretch rounded-full" style={{ background: e.color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{e.title}</span>
                {live && <span className="shrink-0 text-xs font-semibold text-accent">Now</span>}
              </div>
              <div className="text-xs text-muted tabular-nums">
                {e.allDay ? "All day" : `${e.startTime} – ${e.endTime}`} · {e.calendar}
              </div>
              {e.location && (
                <div className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
                  <MapPin size={12} /> {e.location}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
