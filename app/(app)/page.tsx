import { db } from "@/lib/db";
import { dayOfYear, formatDay, formatDayLong, formatTime, greeting, todayKey } from "@/lib/dates";
import { getWeather, WEATHER_PLACE } from "@/lib/weather";
import { quoteForDay } from "@/lib/quotes";
import { Card } from "@/components/ui";
import { FocusInput } from "@/components/today/focus-input";
import { TaskBoard } from "@/components/today/task-board";
import { CarryOver } from "@/components/today/carry-over";

export default async function TodayPage() {
  const today = todayKey();
  const [note, tasks, oldTasks, weather] = await Promise.all([
    db.dailyNote.findUnique({ where: { day: today } }),
    db.task.findMany({ where: { day: today }, orderBy: { sortOrder: "asc" } }),
    db.task.findMany({ where: { day: { lt: today }, done: false }, orderBy: [{ day: "asc" }, { sortOrder: "asc" }] }),
    getWeather(),
  ]);
  const quote = quoteForDay(dayOfYear(today));
  const name = process.env.USER_NAME ?? "Stijn";
  const openCount = tasks.filter((t) => !t.done).length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          {greeting()}, {name}
        </h1>
        <p className="mt-1 text-muted">
          {formatDayLong(today)} · {formatTime(new Date())} · {openCount} open {openCount === 1 ? "task" : "tasks"}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="One focus for today">
            <FocusInput initial={note?.focus ?? ""} />
          </Card>

          {oldTasks.length > 0 && (
            <CarryOver
              tasks={oldTasks.map((t) => ({ id: t.id, title: t.title, day: formatDay(t.day) }))}
            />
          )}

          <TaskBoard
            tasks={tasks.map((t) => ({
              id: t.id,
              title: t.title,
              done: t.done,
              isPriority: t.isPriority,
              timesCarried: t.timesCarried,
            }))}
          />
        </div>

        <div className="space-y-6">
          <Card title={`Weather · ${WEATHER_PLACE}`}>
            {weather ? (
              <div>
                <div className="flex items-center gap-3">
                  <span className="text-4xl" aria-hidden>
                    {weather.icon}
                  </span>
                  <div>
                    <div className="text-3xl font-semibold">{weather.temp}°C</div>
                    <div className="text-sm text-muted">
                      {weather.label} · feels like {weather.feelsLike}°
                    </div>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div><dt className="text-muted">Min / max</dt><dd>{weather.min}° / {weather.max}°</dd></div>
                  <div><dt className="text-muted">Rain chance</dt><dd>{weather.rainChance}%</dd></div>
                  <div><dt className="text-muted">Wind</dt><dd>{weather.wind} km/h</dd></div>
                  <div><dt className="text-muted">Sun</dt><dd>{weather.sunrise}–{weather.sunset}</dd></div>
                </dl>
              </div>
            ) : (
              <p className="text-sm text-muted">Weather is not available right now. Check your internet connection.</p>
            )}
          </Card>

          <Card title="Daily Stoic">
            <blockquote className="text-lg leading-relaxed">“{quote.text}”</blockquote>
            <p className="mt-2 text-sm text-muted">— {quote.author}</p>
          </Card>

          <Card title="Agenda">
            <p className="text-sm text-muted">Your Apple Calendar events appear here after build phase 7.</p>
          </Card>

          <Card title="Morning brief">
            <p className="text-sm text-muted">A short AI summary of your day arrives in build phase 8.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
