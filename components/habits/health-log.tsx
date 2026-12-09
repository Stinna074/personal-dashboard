"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, Moon, NotebookPen, Plus, Trash2 } from "lucide-react";
import { addWorkout, deleteWorkout, saveJournal, saveSleep } from "@/actions/health";

type Workout = { id: string; type: string; minutes: number | null; notes: string | null };

const input = "rounded-lg border border-line bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus:border-accent";
const QUALITY = ["Very bad", "Bad", "OK", "Good", "Great"];
const WORKOUT_TYPES = ["Gym", "Run", "Walk", "Cycling", "Swimming", "Football", "Yoga", "Other"];

export function HealthLog({
  day,
  dayLabel,
  prevHref,
  nextHref,
  sleepHours,
  sleepQuality,
  appleSleepHours,
  journal,
  workouts,
}: {
  day: string;
  dayLabel: string;
  prevHref: string;
  nextHref: string | null;
  sleepHours: number | null;
  sleepQuality: number | null;
  appleSleepHours: number | null;
  journal: string;
  workouts: Workout[];
}) {
  return (
    <div>
      <div className="mb-5 flex items-center gap-2">
        <Link href={prevHref} scroll={false} aria-label="Previous day" className="rounded-lg p-1.5 text-muted hover:bg-card-hover hover:text-fg">
          <ChevronLeft size={18} />
        </Link>
        <div className="min-w-40 text-center font-semibold">{dayLabel}</div>
        {nextHref ? (
          <Link href={nextHref} scroll={false} aria-label="Next day" className="rounded-lg p-1.5 text-muted hover:bg-card-hover hover:text-fg">
            <ChevronRight size={18} />
          </Link>
        ) : (
          <span className="w-[30px]" />
        )}
      </div>
      {/* key={day} resets the forms when you switch days */}
      <div key={day} className="grid gap-6 lg:grid-cols-3 uw:grid-cols-1">
        <SleepForm day={day} hours={sleepHours} quality={sleepQuality} appleHours={appleSleepHours} />
        <WorkoutForm day={day} workouts={workouts} />
        <JournalForm day={day} text={journal} />
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="border-l-2 border-line py-1 pl-4">
      <div className="mb-3 flex items-center gap-2 font-medium">
        <span className="text-accent">{icon}</span>
        {title}
      </div>
      {children}
    </div>
  );
}

function SleepForm({ day, hours: h, quality: q, appleHours }: { day: string; hours: number | null; quality: number | null; appleHours: number | null }) {
  const [hours, setHours] = useState(h === null ? "" : String(h).replace(".", ","));
  const [quality, setQuality] = useState<number | null>(q);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function save(nextQuality = quality) {
    start(async () => {
      // With Apple Health the hours come from the phone; only the quality is saved here.
      const typed = hours === "" ? null : Number(hours.replace(",", "."));
      await saveSleep(day, appleHours !== null ? h : typed, nextQuality);
      setSaved(true);
    });
  }

  return (
    <Section icon={<Moon size={18} />} title="Sleep">
      {appleHours !== null ? (
        <div className="text-sm text-muted">
          Hours slept
          <div className="mt-1 flex items-baseline gap-2">
            <span className="figure text-2xl text-fg">{`${Math.floor(appleHours)}h ${String(Math.round((appleHours % 1) * 60)).padStart(2, "0")}m`}</span>
            <span className="text-xs">from Apple Health</span>
          </div>
        </div>
      ) : (
      <label className="block text-sm text-muted">
        Hours slept
        <input
          inputMode="decimal"
          value={hours}
          onChange={(e) => {
            setHours(e.target.value);
            setSaved(false);
          }}
          onBlur={() => save()}
          placeholder="7,5"
          className={`${input} mt-1 w-full`}
        />
      </label>
      )}
      <div className="mt-3 text-sm text-muted">Quality</div>
      <div className="mt-1 flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            title={QUALITY[n - 1]}
            aria-label={`Quality ${n}: ${QUALITY[n - 1]}`}
            onClick={() => {
              setQuality(n);
              setSaved(false);
              save(n);
            }}
            className={`size-9 rounded-lg text-sm font-semibold transition-colors ${
              quality !== null && n <= quality ? "bg-brand" : "border border-line text-muted hover:bg-card-hover"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-2 h-4 text-xs text-muted">{pending ? "Saving…" : saved ? "Saved" : quality ? QUALITY[quality - 1] : ""}</p>
    </Section>
  );
}

function WorkoutForm({ day, workouts }: { day: string; workouts: Workout[] }) {
  const [type, setType] = useState("Gym");
  const [minutes, setMinutes] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await addWorkout(day, { type, minutes: minutes ? Number(minutes) : null, notes });
      if (res.error) setError(res.error);
      else {
        setMinutes("");
        setNotes("");
        setError(null);
      }
    });
  }

  return (
    <Section icon={<Dumbbell size={18} />} title="Workouts">
      {workouts.length > 0 && (
        <ul className="mb-3 space-y-1.5">
          {workouts.map((w) => (
            <li key={w.id} className="group flex items-start justify-between gap-2 rounded-lg bg-card px-3 py-2 text-sm">
              <div>
                <span className="font-medium">{w.type}</span>
                {w.minutes && <span className="text-muted">, {w.minutes} min</span>}
                {w.notes && <div className="text-xs text-muted">{w.notes}</div>}
              </div>
              <button aria-label="Delete workout" onClick={() => start(() => deleteWorkout(w.id))} className="text-muted hover:text-danger">
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="space-y-2">
        <div className="flex gap-2">
          <select value={type} onChange={(e) => setType(e.target.value)} className={`${input} flex-1`} aria-label="Workout type">
            {WORKOUT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} placeholder="min" className={`${input} w-20`} aria-label="Minutes" />
        </div>
        <div className="flex gap-2">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" aria-label="Workout notes (optional)" className={`${input} min-w-0 flex-1`} />
          <button disabled={pending} aria-label="Add workout" className="bg-brand grid place-items-center rounded-lg px-3 disabled:opacity-60">
            <Plus size={16} />
          </button>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </form>
    </Section>
  );
}

function JournalForm({ day, text: initial }: { day: string; text: string }) {
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();

  return (
    <Section icon={<NotebookPen size={18} />} title="Journal">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text === saved) return;
          start(async () => {
            await saveJournal(day, text);
            setSaved(text);
          });
        }}
        rows={6}
        placeholder="How did today go? What did you learn?"
        aria-label="Journal"
        className={`${input} w-full resize-y`}
      />
      <p className="mt-1 h-4 text-xs text-muted">{pending ? "Saving…" : text !== saved ? "Click outside the box to save" : saved ? "Saved" : ""}</p>
    </Section>
  );
}
