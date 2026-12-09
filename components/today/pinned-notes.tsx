"use client";

import { useRouter } from "next/navigation";
import { NoteCard, type NoteView } from "@/components/notes/notes-board";

export function PinnedNotes({ notes }: { notes: NoteView[] }) {
  const router = useRouter();
  return (
    <div className="space-y-6">
      {notes.map((n) => (
        <NoteCard key={n.id} note={n} compact onOpen={() => router.push("/notes")} />
      ))}
    </div>
  );
}
