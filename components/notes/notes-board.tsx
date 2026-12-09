"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ListChecks, NotebookPen, Pin, PinOff, Plus, Search, Trash2, X } from "lucide-react";
import { addNoteItem, createNote, deleteNote, deleteNoteItem, resetListItems, toggleNoteItem, togglePin, updateNote } from "@/actions/notes";
import { Modal, inputClass, labelClass } from "@/components/modal";
import { EmptyState, PageHeader, pillPrimary, pillSecondary } from "@/components/ui";
import { TIME_ZONE } from "@/lib/dates";

export type NoteItemView = { id: string; text: string; done: boolean };
export type NoteView = { id: string; title: string; body: string | null; kind: "note" | "list"; pinned: boolean; updatedAt: string; items: NoteItemView[] };

const dmy = (iso: string) => new Date(iso).toLocaleDateString("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TIME_ZONE });

export function NotesBoard({ notes }: { notes: NoteView[] }) {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => n.title.toLowerCase().includes(q) || (n.body ?? "").toLowerCase().includes(q) || n.items.some((i) => i.text.toLowerCase().includes(q)));
  }, [notes, query]);
  const pinned = shown.filter((n) => n.pinned);
  const rest = shown.filter((n) => !n.pinned);
  const open = notes.find((n) => n.id === openId) ?? null;

  function make(kind: "note" | "list") {
    start(async () => {
      const res = await createNote({ title: "", kind });
      router.refresh();
      setOpenId(res.id);
    });
  }

  const actions = (
    <>
      <button onClick={() => make("list")} disabled={pending} className={pillSecondary}>
        <ListChecks size={15} /> New list
      </button>
      <button onClick={() => make("note")} disabled={pending} className={pillPrimary}>
        <Plus size={15} /> New note
      </button>
    </>
  );

  return (
    <div className="space-y-6 uw:space-y-8">
      <PageHeader title="Notes & lists" subtitle="Quick notes, and lists you tick off, like shopping or packing. Pinned notes also show on Today." actions={actions} />

      {notes.length === 0 ? (
        <EmptyState
          icon={<NotebookPen size={24} />}
          title="Nothing written down yet"
          text="Start a list for groceries or packing, or a note for ideas, gift ideas or anything you want to remember."
          action={<div className="flex flex-wrap justify-center gap-2">{actions}</div>}
        />
      ) : (
        <>
          <label className="glass flex max-w-md items-center gap-2 rounded-full px-4 py-2">
            <Search size={15} className="shrink-0 text-muted" />
            <span className="sr-only">Search notes</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes and lists" className="w-full bg-transparent text-sm outline-none" />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Clear search" className="grid size-7 place-items-center rounded-full text-muted hover:text-fg">
                <X size={14} />
              </button>
            )}
          </label>
          {shown.length === 0 && <p className="text-sm text-muted">Nothing matches “{query}”.</p>}
          {pinned.length > 0 && <Section title="Pinned" notes={pinned} onOpen={setOpenId} />}
          {rest.length > 0 && <Section title={pinned.length ? "Everything else" : undefined} notes={rest} onOpen={setOpenId} />}
        </>
      )}

      {open && <NoteEditor key={open.id} note={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Section({ title, notes, onOpen }: { title?: string; notes: NoteView[]; onOpen: (id: string) => void }) {
  return (
    <section className="space-y-3">
      {title && <h2 className="label-text px-1">{title}</h2>}
      <div className="columns-1 gap-6 sm:columns-2 xl:columns-3 uw:columns-4 uwx:columns-6 [&>*]:mb-6">
        {notes.map((n) => (
          <NoteCard key={n.id} note={n} onOpen={() => onOpen(n.id)} />
        ))}
      </div>
    </section>
  );
}

export function NoteCard({ note, onOpen, compact }: { note: NoteView; onOpen: () => void; compact?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const open = note.items.filter((i) => !i.done);
  const done = note.items.length - open.length;
  const visible = compact ? open.slice(0, 5) : [...open, ...note.items.filter((i) => i.done)].slice(0, 12);

  return (
    <article className="glass card-shadow break-inside-avoid rounded-3xl p-5">
      <div className="flex items-start gap-2">
        <button onClick={onOpen} className="min-w-0 flex-1 text-left">
          <h3 className="truncate text-lg">{note.title}</h3>
          <p className="text-xs text-muted">
            {note.kind === "list" ? `${open.length} to do${done ? `, ${done} done` : ""}` : `Edited ${dmy(note.updatedAt)}`}
          </p>
        </button>
        <button
          onClick={() => start(async () => { await togglePin(note.id); router.refresh(); })}
          disabled={pending}
          aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
          title={note.pinned ? "Unpin" : "Pin to Today"}
          className={`grid size-9 shrink-0 place-items-center rounded-full hover:bg-card-hover ${note.pinned ? "text-accent" : "text-muted"}`}
        >
          {note.pinned ? <PinOff size={15} /> : <Pin size={15} />}
        </button>
      </div>
      {note.kind === "note" ? (
        <button onClick={onOpen} className="mt-3 block min-h-8 w-full text-left">
          <p className={`whitespace-pre-wrap text-sm text-fg/85 ${compact ? "line-clamp-4" : "line-clamp-[10]"}`}>{note.body || <span className="text-muted">Empty note. Open it to write.</span>}</p>
        </button>
      ) : (
        <>
          <ul className="mt-3 space-y-0.5">
            {visible.map((i) => (
              <ListItem key={`${i.id}-${i.done}`} item={i} />
            ))}
          </ul>
          {note.items.length > visible.length && (
            <button onClick={onOpen} className="mt-1 min-h-8 text-xs text-muted hover:text-fg">
              Show all {note.items.length} items
            </button>
          )}
          {!compact && <AddItem noteId={note.id} />}
        </>
      )}
    </article>
  );
}

function ListItem({ item, editable }: { item: NoteItemView; editable?: boolean }) {
  // Remounted (via its key) when the saved value changes, so this starts from the saved value.
  const [done, setDone] = useState(item.done);
  const [, start] = useTransition();
  const router = useRouter();
  return (
    <li className="group flex items-center gap-2">
      <button
        onClick={() => {
          setDone(!done);
          start(async () => { await toggleNoteItem(item.id); router.refresh(); });
        }}
        role="checkbox"
        aria-checked={done}
        className="flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 text-left text-sm hover:bg-card-hover"
      >
        <span className={`grid size-5 shrink-0 place-items-center rounded-md border ${done ? "border-accent bg-accent text-on-ink" : "border-line"}`}>{done && <Check size={13} />}</span>
        <span className={`min-w-0 flex-1 break-words ${done ? "text-muted line-through" : ""}`}>{item.text}</span>
      </button>
      {editable && (
        <button
          onClick={() => start(async () => { await deleteNoteItem(item.id); router.refresh(); })}
          aria-label={`Remove ${item.text}`}
          className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-card-hover hover:text-danger"
        >
          <X size={14} />
        </button>
      )}
    </li>
  );
}

function AddItem({ noteId }: { noteId: string }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const t = text.trim();
        if (!t) return;
        setText("");
        start(async () => { await addNoteItem(noteId, t); router.refresh(); });
      }}
      className="mt-2 flex items-center gap-2"
    >
      <label className="sr-only" htmlFor={`add-${noteId}`}>Add an item</label>
      <input id={`add-${noteId}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add an item" className={`${inputClass} py-1.5`} />
      <button disabled={pending || !text.trim()} aria-label="Add item" className="grid size-9 shrink-0 place-items-center rounded-full bg-card-hover text-muted hover:text-fg disabled:opacity-50">
        <Plus size={16} />
      </button>
    </form>
  );
}

function NoteEditor({ note, onClose }: { note: NoteView; onClose: () => void }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body ?? "");
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = title !== note.title || body !== (note.body ?? "");

  function save(after?: () => void) {
    start(async () => {
      if (dirty) await updateNote(note.id, { title, body: note.kind === "note" ? body : undefined });
      router.refresh();
      after?.();
    });
  }

  const done = note.items.filter((i) => i.done).length;

  return (
    <Modal title={note.kind === "list" ? "List" : "Note"} onClose={() => save(onClose)} wide>
      <div className="space-y-4">
        <label className="block">
          <span className={labelClass}>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => dirty && save()} className={`${inputClass} mt-1 text-base`} />
        </label>
        {note.kind === "note" ? (
          <label className="block">
            <span className={labelClass}>Text</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={12} className={`${inputClass} mt-1 leading-relaxed`} placeholder="Write anything…" />
          </label>
        ) : (
          <div>
            <span className={labelClass}>Items</span>
            <ul className="mt-1 space-y-0.5">
              {[...note.items.filter((i) => !i.done), ...note.items.filter((i) => i.done)].map((i) => (
                <ListItem key={`${i.id}-${i.done}`} item={i} editable />
              ))}
            </ul>
            {note.items.length === 0 && <p className="py-2 text-sm text-muted">No items yet. Add the first one below.</p>}
            <AddItem noteId={note.id} />
            {note.items.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button disabled={pending || done === 0} onClick={() => start(async () => { await resetListItems(note.id, "clear"); router.refresh(); })} className={`${pillSecondary} px-3 py-1 text-xs disabled:opacity-50`}>
                  Remove ticked items
                </button>
                <button disabled={pending || done === 0} onClick={() => start(async () => { await resetListItems(note.id, "untick"); router.refresh(); })} className={`${pillSecondary} px-3 py-1 text-xs disabled:opacity-50`}>
                  Untick all (use again)
                </button>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <button onClick={() => save(onClose)} disabled={pending} className={pillPrimary}>
            {dirty ? "Save and close" : "Close"}
          </button>
          <button
            onClick={() => start(async () => { await togglePin(note.id); router.refresh(); })}
            disabled={pending}
            className={pillSecondary}
          >
            {note.pinned ? <PinOff size={15} /> : <Pin size={15} />} {note.pinned ? "Unpin" : "Pin to Today"}
          </button>
          <button
            onClick={() => {
              if (confirm(`Delete "${note.title}"? This can't be undone.`)) start(async () => { await deleteNote(note.id); onClose(); router.refresh(); });
            }}
            disabled={pending}
            className="ml-auto inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-danger"
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>
    </Modal>
  );
}
