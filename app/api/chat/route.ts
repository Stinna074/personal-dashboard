import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import { ensureConfig } from "@/lib/config";
import { aiModel, ai, aiConfigured, aiErrorMessage, fallbackParams } from "@/lib/ai/client";
import { TOOLS, runTool, systemPrompt, toolLabel } from "@/lib/ai/tools";
import { parseMeta, type ChatMessageView, type Proposal } from "@/lib/ai/proposals";
import { formatDay } from "@/lib/dates";

export const dynamic = "force-dynamic";

const HISTORY = 30; // earlier messages sent along as context
const MAX_ROUNDS = 8; // tool-call rounds per answer

function toView(m: { id: string; role: string; content: string; meta: string | null; createdAt: Date }): ChatMessageView {
  return {
    id: m.id,
    role: m.role === "user" ? "user" : "assistant",
    content: m.content,
    proposals: parseMeta(m.meta).proposals ?? [],
    createdAt: m.createdAt.toISOString(),
  };
}

export async function GET() {
  const rows = await db.chatMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return Response.json({ configured: aiConfigured(), messages: rows.reverse().map(toView) });
}

export async function DELETE() {
  await db.chatMessage.deleteMany();
  return Response.json({ ok: true });
}

/** Turns stored messages into API history: plain text only, with a note about proposals. */
function historyParams(rows: { role: string; content: string; meta: string | null }[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const r of rows) {
    let text = r.content;
    if (r.role === "assistant") {
      const notes = (parseMeta(r.meta).proposals ?? []).map((p) => `[Proposed ${proposalLine(p)} - ${p.status}]`);
      if (notes.length) text = `${text}\n\n${notes.join("\n")}`.trim();
    }
    if (!text.trim()) continue;
    if (out.length === 0 && r.role !== "user") continue; // history must start with the user
    out.push({ role: r.role === "user" ? "user" : "assistant", content: text });
  }
  return out;
}

function proposalLine(p: Proposal) {
  return p.kind === "task" ? `task "${p.title}" on ${formatDay(p.day)}${p.top3 ? " (top 3)" : ""}` : `journal entry for ${formatDay(p.day)}`;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { message?: unknown };
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 4000) : "";
  if (!message) return Response.json({ error: "Empty message." }, { status: 400 });
  await ensureConfig();
  if (!aiConfigured()) return Response.json({ error: "Add your Claude API key on the Settings page to use the assistant." }, { status: 400 });

  const userRow = await db.chatMessage.create({ data: { role: "user", content: message } });
  const rows = (await db.chatMessage.findMany({ orderBy: { createdAt: "desc" }, take: HISTORY })).reverse();
  const messages = historyParams(rows);
  const system = systemPrompt(); // frozen for this whole answer

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // the browser closed the panel; keep going so the answer is still saved
        }
      };
      send({ type: "user", message: toView({ ...userRow }) });

      let text = "";
      const proposals: Proposal[] = [];
      let errorText: string | null = null;
      let jsonRetries = 0;

      try {
        for (let round = 0; round < MAX_ROUNDS; round++) {
          const s = ai().beta.messages.stream(
            {
              model: aiModel(),
              max_tokens: 16000,
              system,
              tools: TOOLS,
              messages,
              thinking: { type: "adaptive" },
              output_config: { effort: "medium" },
              ...fallbackParams(),
            },
            { signal: request.signal },
          );
          s.on("text", (delta) => {
            text += delta;
            send({ type: "text", delta });
          });

          let reply: Anthropic.Beta.BetaMessage;
          try {
            reply = await s.finalMessage();
            jsonRetries = 0;
          } catch (err) {
            if (err instanceof Anthropic.APIError || jsonRetries++ >= 2) throw err;
            continue; // unparseable tool input or dropped connection: ask again
          }

          if (reply.stop_reason === "refusal") {
            const note = "\n\nI can't help with that one.";
            text += note;
            send({ type: "text", delta: note });
            break;
          }
          if (reply.stop_reason === "pause_turn") {
            messages.push({ role: "assistant", content: reply.content });
            continue;
          }
          const toolUses = reply.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
          if (toolUses.length === 0 || reply.stop_reason === "max_tokens") break;

          messages.push({ role: "assistant", content: reply.content });
          send({ type: "status", text: [...new Set(toolUses.map((t) => toolLabel(t.name)))].join(", ") + "…" });
          if (text && !text.endsWith("\n")) {
            text += "\n\n";
            send({ type: "text", delta: "\n\n" });
          }

          const results = await Promise.all(toolUses.map((t) => runTool(t.name, t.input)));
          const toolResults: Anthropic.Beta.BetaToolResultBlockParam[] = toolUses.map((t, i) => {
            const r = results[i];
            if (r.proposal) {
              proposals.push(r.proposal);
              send({ type: "proposal", proposal: r.proposal });
            }
            return { type: "tool_result", tool_use_id: t.id, content: r.content, ...(r.isError ? { is_error: true } : {}) };
          });
          messages.push({ role: "user", content: toolResults });
          send({ type: "status", text: null });
        }
      } catch (err) {
        if (request.signal.aborted) errorText = null;
        else errorText = aiErrorMessage(err);
      }

      const content = text.trim() || (proposals.length ? "Here you go, press Confirm to save." : "");
      if (content || proposals.length) {
        const saved = await db.chatMessage.create({
          data: { role: "assistant", content, meta: proposals.length ? JSON.stringify({ proposals }) : null },
        });
        send({ type: "done", message: toView(saved) });
      } else {
        send({ type: "done", message: null });
      }
      if (errorText) send({ type: "error", message: errorText });
      try {
        controller.close();
      } catch {
        // already closed
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
