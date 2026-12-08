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
        <h3 className="mb-2 text-xs font-semibold text-muted">Tomorrow · {formatDayLong(tomorrow)}</h3>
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
            className={`flex items-stretch gap-3 rounded-2xl px-3 py-2.5 ${live ? "bg-accent-soft" : "bg-card-hover"} ${past || dim ? "opacity-60" : ""}`}
          >
            <span className="w-11 shrink-0 pt-0.5 text-xs font-medium tabular-nums text-muted">{e.allDay ? "All day" : e.startTime}</span>
            <span className="w-1 shrink-0 rounded-full" style={{ background: e.color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-semibold">{e.title}</span>
                {live && <span className="shrink-0 rounded-full bg-accent px-2 text-[11px] font-semibold leading-5 text-white dark:text-[#3b2418]">Now</span>}
              </div>
              <div className="flex items-center gap-1 truncate text-xs text-muted">
                {e.location ? (
                  <>
                    <MapPin size={11} /> {e.location}
                  </>
                ) : (
                  <>{e.allDay ? e.calendar : `until ${e.endTime} · ${e.calendar}`}</>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
