// Things the assistant suggests creating. Nothing is saved until you press Confirm.
export type ProposalStatus = "pending" | "saved" | "dismissed";

export type Proposal =
  | { id: string; kind: "task"; title: string; day: string; top3: boolean; status: ProposalStatus; note?: string }
  | { id: string; kind: "journal"; day: string; text: string; status: ProposalStatus; note?: string };

export type ChatMeta = { proposals?: Proposal[] };

export type ChatMessageView = { id: string; role: "user" | "assistant"; content: string; proposals: Proposal[]; createdAt: string };

export function parseMeta(meta: string | null): ChatMeta {
  if (!meta) return {};
  try {
    return JSON.parse(meta) as ChatMeta;
  } catch {
    return {};
  }
}
