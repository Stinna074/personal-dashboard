"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CornerDownLeft, Loader2, NotebookPen, Sparkles, Trash2, X, ListTodo } from "lucide-react";
import { confirmProposal, dismissProposal } from "@/actions/chat";
import type { ChatMessageView, Proposal } from "@/lib/ai/proposals";
import { RichText } from "@/components/rich-text";

const SUGGESTIONS = [
  "How did my trading go this week?",
  "What should I focus on today?",
  "How has my sleep been lately?",
  "Plan my tomorrow with 3 tasks",
];

type Live = { text: string; proposals: Proposal[]; status: string | null };

export function Assistant({ configured: initialConfigured }: { configured: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [configured, setConfigured] = useState(initialConfigured);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [live, setLive] = useState<Live | null>(null);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const busy = live !== null;

  // Open with the button, Ctrl/Cmd+J, or from anywhere via the "open-assistant" event.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-assistant", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-assistant", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    fetch("/api/chat")
      .then((r) => r.json())
      .then((data: { configured: boolean; messages: ChatMessageView[] }) => {
        if (cancelled) return;
        setConfigured(data.configured);
        setMessages(data.messages);
        setLoaded(true);
      })
      .catch(() => !cancelled && setError("Could not load the conversation."));
    return () => {
      cancelled = true;
    };
  }, [open, loaded]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, live, open]);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      setInput("");
      setError(null);
      setLive({ text: "", proposals: [], status: "Thinking…" });
      const tempId = `temp-${messages.length}`;
      setMessages((m) => [...m, { id: tempId, role: "user", content: message, proposals: [], createdAt: new Date().toISOString() }]);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "The assistant is not available.");
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const ev = JSON.parse(line);
            if (ev.type === "user") setMessages((m) => m.map((x) => (x.id === tempId ? ev.message : x)));
            if (ev.type === "text") setLive((l) => l && { ...l, text: l.text + ev.delta, status: null });
            if (ev.type === "status") setLive((l) => l && { ...l, status: ev.text });
            if (ev.type === "proposal") setLive((l) => l && { ...l, proposals: [...l.proposals, ev.proposal] });
            if (ev.type === "done" && ev.message) setMessages((m) => [...m, ev.message]);
            if (ev.type === "error") setError(ev.message);
          }
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setLive(null);
      }
    },
    [busy, messages.length],
  );

  async function clearChat() {
    if (busy) return;
    await fetch("/api/chat", { method: "DELETE" });
    setMessages([]);
    setError(null);
  }

  async function act(messageId: string, proposal: Proposal, kind: "confirm" | "dismiss") {
    const result = kind === "confirm" ? await confirmProposal(messageId, proposal.id) : await dismissProposal(messageId, proposal.id);
    if ("error" in result && result.error) {
      setError(result.error);
      return;
    }
    if ("proposal" in result && result.proposal) {
      const updated = result.proposal;
      setMessages((ms) =>
        ms.map((m) => (m.id === messageId ? { ...m, proposals: m.proposals.map((p) => (p.id === proposal.id ? updated : p)) } : m)),
      );
      if (kind === "confirm") router.refresh();
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Open assistant"
        title="Assistant (Ctrl+J)"
        className="bg-brand card-shadow fixed right-4 bottom-4 z-40 flex h-14 w-14 items-center justify-center rounded-full transition hover:scale-105 md:right-6 md:bottom-6"
      >
        {open ? <X size={22} /> : <Sparkles size={22} />}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#1e120b]/55 md:bg-transparent" onClick={() => setOpen(false)}>
          <aside
            role="dialog"
            aria-label="Assistant"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full flex-col border-l shadow-2xl shadow-black/20 border-line bg-card md:my-4 md:mr-4 md:h-[calc(100%-2rem)] md:w-[440px] md:rounded-2xl md:border"
          >
            <header className="flex items-center gap-3 border-b border-line px-4 py-3">
              <span className="bg-brand flex h-9 w-9 items-center justify-center rounded-xl">
                <Sparkles size={18} />
              </span>
              <div className="flex-1 leading-tight">
                <div className="font-semibold">Assistant</div>
                <div className="text-xs text-muted">Reads your dashboard · asks before saving</div>
              </div>
              <button onClick={clearChat} disabled={busy || messages.length === 0} title="Clear conversation" className="rounded-lg p-2 text-muted hover:bg-card-hover hover:text-fg disabled:opacity-40">
                <Trash2 size={16} />
              </button>
              <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-2 text-muted hover:bg-card-hover hover:text-fg">
                <X size={18} />
              </button>
            </header>

            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {!configured ? (
                <div className="rounded-xl bg-accent-soft p-4 text-sm leading-relaxed">
                  <p className="font-medium">The assistant needs a Claude API key.</p>
                  <p className="mt-2 text-muted">
                    Add <code>ANTHROPIC_API_KEY</code> to your <code>.env.local</code> file and restart the dashboard. The README explains where to get one.
                  </p>
                </div>
              ) : messages.length === 0 && !live ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted">Ask anything about your tasks, calendar, habits, sleep, journal, trades, money or goals.</p>
                  <div className="flex flex-col gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button key={s} onClick={() => send(s)} className="rounded-xl border border-line px-3 py-2 text-left text-sm hover:bg-card-hover">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {messages.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="bg-brand max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2 text-sm whitespace-pre-wrap">{m.content}</div>
                  </div>
                ) : (
                  <div key={m.id} className="space-y-2">
                    {m.content && <RichText text={m.content} />}
                    {m.proposals.map((p) => (
                      <ProposalCard key={p.id} proposal={p} onConfirm={() => act(m.id, p, "confirm")} onDismiss={() => act(m.id, p, "dismiss")} />
                    ))}
                  </div>
                ),
              )}

              {live && (
                <div className="space-y-2">
                  {live.text && <RichText text={live.text} />}
                  {live.proposals.map((p) => (
                    <ProposalCard key={p.id} proposal={p} />
                  ))}
                  {live.status && (
                    <div className="flex items-center gap-2 text-sm text-muted">
                      <Loader2 size={14} className="animate-spin" /> {live.status}
                    </div>
                  )}
                </div>
              )}

              {error && <p className="rounded-xl bg-danger/15 px-3 py-2 text-sm text-danger">{error}</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="border-t border-line p-3"
            >
              <div className="flex items-end gap-2 rounded-xl border border-line bg-bg/40 px-3 py-2 focus-within:border-accent">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(input);
                    }
                  }}
                  rows={Math.min(5, Math.max(1, input.split("\n").length))}
                  placeholder={configured ? "Ask about your day, trades, habits…" : "Add an API key first"}
                  disabled={!configured}
                  className="max-h-32 flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted"
                />
                <button type="submit" disabled={busy || !input.trim() || !configured} aria-label="Send" className="bg-brand rounded-lg p-2 disabled:opacity-40">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <CornerDownLeft size={16} />}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-muted">Enter to send · Shift+Enter for a new line · Ctrl+J to open or close</p>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}

function ProposalCard({ proposal: p, onConfirm, onDismiss }: { proposal: Proposal; onConfirm?: () => Promise<void>; onDismiss?: () => Promise<void> }) {
  const [working, setWorking] = useState(false);
  const day = p.day.split("-").reverse().join("-");
  const run = async (fn?: () => Promise<void>) => {
    if (!fn) return;
    setWorking(true);
    await fn();
    setWorking(false);
  };
  return (
    <div className="rounded-xl border border-accent/40 bg-accent-soft/50 p-3 text-sm">
      <div className="flex items-center gap-2 text-xs font-medium text-accent">
        {p.kind === "task" ? <ListTodo size={14} /> : <NotebookPen size={14} />}
        {p.kind === "task" ? `New task · ${day}${p.top3 ? " · Top 3" : ""}` : `Journal entry · ${day}`}
      </div>
      <p className="mt-1.5 whitespace-pre-wrap">{p.kind === "task" ? p.title : p.text}</p>
      <div className="mt-2.5 flex items-center gap-2">
        {p.status === "pending" ? (
          <>
            <button disabled={working || !onConfirm} onClick={() => run(onConfirm)} className="bg-brand flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50">
              <Check size={14} /> Confirm
            </button>
            <button disabled={working || !onDismiss} onClick={() => run(onDismiss)} className="rounded-lg px-3 py-1.5 text-xs text-muted hover:bg-card-hover disabled:opacity-50">
              Dismiss
            </button>
          </>
        ) : p.status === "saved" ? (
          <span className="flex items-center gap-1 text-xs font-medium text-good">
            <Check size={14} /> Saved{p.note ? ` · ${p.note}` : ""}
          </span>
        ) : (
          <span className="text-xs text-muted">Dismissed</span>
        )}
      </div>
    </div>
  );
}
