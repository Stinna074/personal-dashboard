"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Cake, Contact, MessageCircleHeart, Pencil, Plus, Trash2 } from "lucide-react";
import { deletePerson, markContacted, savePerson } from "@/actions/people";
import { DateInput } from "@/components/date-input";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { Card, EmptyState, PageHeader, pillPrimary, pillSecondary } from "@/components/ui";
import { CONTACT_EVERY, MONTHS, RELATIONS, agoLabel, birthdayLabel, contactOverdue, inDaysLabel, nextBirthday, type PersonLike } from "@/lib/people";

export type PersonView = PersonLike & { notes: string | null };

const relationLabel = (v: string | null) => RELATIONS.find((r) => r.value === v)?.label ?? "";
const everyLabel = (n: number | null) => (n ? (CONTACT_EVERY.find((c) => c.value === n)?.label ?? `Every ${n} days`).toLowerCase() : "");

export function PeopleBoard({ people, today }: { people: PersonView[]; today: string }) {
  const [editing, setEditing] = useState<PersonView | "new" | null>(null);

  const birthdays = people
    .map((p) => ({ p, b: nextBirthday(p, today) }))
    .filter((x): x is { p: PersonView; b: NonNullable<ReturnType<typeof nextBirthday>> } => !!x.b && x.b.inDays <= 60)
    .sort((a, b) => a.b.inDays - b.b.inDays);
  const reachOut = people
    .map((p) => ({ p, late: contactOverdue(p, today) }))
    .filter((x): x is { p: PersonView; late: number } => x.late !== null)
    .sort((a, b) => b.late - a.late);

  const addButton = (
    <button onClick={() => setEditing("new")} className={pillPrimary}>
      <Plus size={15} /> Add a person
    </button>
  );

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader title="People" subtitle="Birthdays and keeping in touch. Today shows who has a birthday soon and who to call." actions={addButton} />

      {people.length === 0 ? (
        <EmptyState
          icon={<Contact size={24} />}
          title="Never miss a birthday again"
          text="Add the people who matter to you, with their birthday. Choose how often you want to be in touch, and Today reminds you when it's been too long."
          action={addButton}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 uw:gap-8">
          <div className="space-y-6 xl:col-span-5 uw:col-span-4">
            <Card title={<><Cake size={16} /> Birthdays, next 60 days</>}>
              {birthdays.length === 0 ? (
                <p className="text-sm text-muted">No birthdays in the next 60 days{people.some((p) => p.birthMonth) ? "." : ". Add birthdays to see them here."}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {birthdays.map(({ p, b }) => (
                    <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-2xl text-center leading-none ${b.inDays <= 1 ? "bg-brand" : "bg-card-hover"}`}>
                        <span>
                          <span className="block text-base font-semibold tabular-nums">{Number(b.day.slice(8))}</span>
                          <span className="block text-[10px] uppercase opacity-75">{MONTHS[Number(b.day.slice(5, 7)) - 1].slice(0, 3)}</span>
                        </span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="text-xs text-muted">
                          {b.inDays === 0 ? "Birthday today" : `Birthday ${inDaysLabel(b.inDays)}`}
                          {b.turns ? `, turns ${b.turns}` : ""}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title={<><MessageCircleHeart size={16} /> Time to reach out</>} subtitle="People you wanted to keep in touch with, longest ago first">
              {reachOut.length === 0 ? (
                <p className="text-sm text-muted">{people.some((p) => p.contactEvery) ? "You're up to date with everyone." : "Set \"keep in touch\" on a person to see them here when it's been too long."}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {reachOut.map(({ p }) => (
                    <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="text-xs text-muted">
                          {p.lastContact ? `Last talked ${agoLabel(p.lastContact, today)}` : "No contact noted yet"}, you wanted {everyLabel(p.contactEvery)}
                        </div>
                      </div>
                      <ContactedButton id={p.id} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card title="Everyone" subtitle={`${people.length} ${people.length === 1 ? "person" : "people"}`} className="xl:col-span-7 uw:col-span-8">
            <ul className="divide-y divide-line uw:grid uw:grid-cols-2 uw:gap-x-8 uw:divide-y-0">
              {people.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm uw:border-b uw:border-line">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent" aria-hidden>
                    {p.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="truncate text-xs text-muted">
                      {[relationLabel(p.relation), p.birthMonth ? `born ${birthdayLabel(p)}` : null, p.contactEvery ? `talk ${everyLabel(p.contactEvery)}` : null, p.lastContact ? `last talked ${agoLabel(p.lastContact, today)}` : null]
                        .filter(Boolean)
                        .join(" · ") || "No details yet"}
                    </div>
                  </div>
                  <ContactedButton id={p.id} subtle />
                  <button onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-fg">
                    <Pencil size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {editing && <PersonForm person={editing === "new" ? null : editing} today={today} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function ContactedButton({ id, subtle }: { id: string; subtle?: boolean }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const router = useRouter();
  return (
    <button
      onClick={() => start(async () => { await markContacted(id); setDone(true); router.refresh(); })}
      disabled={pending || done}
      title="Mark that you talked today"
      className={subtle ? "hidden min-h-9 rounded-full px-3 text-xs text-muted hover:bg-card-hover hover:text-fg sm:inline-block" : `${pillSecondary} min-h-9 px-3 py-1 text-xs`}
    >
      {done ? "Saved" : "Talked today"}
    </button>
  );
}

function PersonForm({ person, today, onClose }: { person: PersonView | null; today: string; onClose: () => void }) {
  const [f, setF] = useState({
    name: person?.name ?? "",
    relation: person?.relation ?? "friend",
    birthDay: person?.birthDay ? String(person.birthDay) : "",
    birthMonth: person?.birthMonth ? String(person.birthMonth) : "",
    birthYear: person?.birthYear ? String(person.birthYear) : "",
    contactEvery: person?.contactEvery ? String(person.contactEvery) : "",
    lastContact: person?.lastContact ?? "",
    notes: person?.notes ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  return (
    <Modal title={person ? `Edit ${person.name}` : "Add a person"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await savePerson({ id: person?.id, ...f, lastContact: f.lastContact || null });
            if (res.error) return setError(res.error);
            onClose();
            router.refresh();
          });
        }}
      >
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <label className="block">
            <span className={labelClass}>Name</span>
            <input value={f.name} onChange={(e) => set("name", e.target.value)} autoFocus className={`${inputClass} mt-1`} />
          </label>
          <label className="block">
            <span className={labelClass}>Who</span>
            <select value={f.relation} onChange={(e) => set("relation", e.target.value)} className={`${inputClass} mt-1`}>
              {RELATIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend className={labelClass}>Birthday (optional)</legend>
          <div className="mt-1 grid grid-cols-[5rem_1fr_6rem] gap-2">
            <select aria-label="Day" value={f.birthDay} onChange={(e) => set("birthDay", e.target.value)} className={inputClass}>
              <option value="">Day</option>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
            <select aria-label="Month" value={f.birthMonth} onChange={(e) => set("birthMonth", e.target.value)} className={inputClass}>
              <option value="">Month</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <input aria-label="Year (optional)" inputMode="numeric" value={f.birthYear} onChange={(e) => set("birthYear", e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Year" className={inputClass} />
          </div>
          <p className="mt-1 text-xs text-muted">The year is optional. With it, you see the age they turn.</p>
        </fieldset>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Keep in touch</span>
            <select value={f.contactEvery} onChange={(e) => set("contactEvery", e.target.value)} className={`${inputClass} mt-1`}>
              <option value="">No reminder</option>
              {CONTACT_EVERY.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className={labelClass}>Last time you talked</span>
            <div className="mt-1">
              <DateInput value={f.lastContact} onChange={(v) => set("lastContact", v)} max={today} className={inputClass} aria-label="Last time you talked" />
            </div>
          </div>
        </div>
        <label className="block">
          <span className={labelClass}>Notes (optional)</span>
          <textarea value={f.notes} onChange={(e) => set("notes", e.target.value)} rows={3} placeholder="Gift ideas, kids' names, things to ask about…" className={`${inputClass} mt-1`} />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className={pillPrimary}>
            Save
          </button>
          <button type="button" onClick={onClose} className={pillSecondary}>
            Cancel
          </button>
          {person && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm(`Remove ${person.name}?`)) start(async () => { await deletePerson(person.id); onClose(); router.refresh(); });
              }}
              className="ml-auto inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-danger"
            >
              <Trash2 size={14} /> Remove
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
