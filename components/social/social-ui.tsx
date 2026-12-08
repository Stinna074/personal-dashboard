"use client";

import { DateInput } from "@/components/date-input";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { importSocial, logSocialDay } from "@/actions/social";
import { inputClass, labelClass } from "@/components/modal";

type Platform = "tiktok" | "linkedin";
const LABEL: Record<Platform, string> = { tiktok: "TikTok", linkedin: "LinkedIn" };

function PlatformSwitch({ value, onChange }: { value: Platform; onChange: (p: Platform) => void }) {
  return (
    <div className="flex gap-1 rounded-full bg-card-hover p-1">
      {(["tiktok", "linkedin"] as const).map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          className={`flex-1 rounded-full px-3 py-1.5 text-sm ${value === p ? "bg-brand font-medium" : "text-muted hover:text-fg"}`}
        >
          {LABEL[p]}
        </button>
      ))}
    </div>
  );
}

/** Upload TikTok Studio CSV files or a LinkedIn .xlsx export. */
export function SocialImport() {
  const router = useRouter();
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("platform", platform);
        start(async () => {
          const r = await importSocial(fd);
          setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: r.message ?? "Imported." });
          if (!r.error) {
            if (fileRef.current) fileRef.current.value = "";
            router.refresh();
          }
        });
      }}
      className="space-y-3"
    >
      <PlatformSwitch value={platform} onChange={setPlatform} />
      <p className="text-xs leading-relaxed text-muted">
        {platform === "tiktok" ? (
          <>
            On a computer, open <b>TikTok Studio → Analytics</b>, pick a date range and click <b>Download data</b>. Upload the CSV files here (you can select
            several at once).
          </>
        ) : (
          <>
            On LinkedIn, open your profile → <b>Analytics</b> → <b>Post impressions</b> (and <b>Followers</b>), choose the past 365 days and click{" "}
            <b>Export</b>. Upload the .xlsx file here.
          </>
        )}
      </p>
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted hover:bg-card-hover">
        <Upload size={16} />
        <input ref={fileRef} name="files" type="file" multiple accept=".csv,.xlsx" className="w-full text-sm file:hidden" />
      </label>
      <button disabled={pending} className="bg-brand w-full rounded-full py-2 text-sm font-medium disabled:opacity-60">
        {pending ? "Importing…" : `Import ${LABEL[platform]} data`}
      </button>
      {msg && <p className={`text-sm ${msg.ok ? "text-good" : "text-danger"}`}>{msg.text}</p>}
    </form>
  );
}

/** Quick manual entry for one day, for when there is no export at hand. */
export function SocialLogForm({ today }: { today: string }) {
  const router = useRouter();
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const empty = { day: today, followers: "", views: "", likes: "", comments: "", shares: "", profileViews: "" };
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const field = (k: keyof typeof f, label: string) => (
    <label className={labelClass}>
      {label}
      <input inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={`${inputClass} mt-1`} />
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await logSocialDay({ platform, ...f });
          setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: "Saved." });
          if (!r.error) {
            setF({ ...empty, day: f.day });
            router.refresh();
          }
        });
      }}
      className="space-y-3"
    >
      <PlatformSwitch value={platform} onChange={setPlatform} />
      <div className="grid grid-cols-2 gap-3">
        <label className={`${labelClass} col-span-2`}>
          Date
          <DateInput value={f.day} max={today} onChange={(v) => setF({ ...f, day: v })} className={`${inputClass} mt-1`} />
        </label>
        {field("followers", "Followers (total)")}
        {field("views", platform === "tiktok" ? "Video views" : "Impressions")}
        {field("likes", platform === "tiktok" ? "Likes" : "Reactions")}
        {field("comments", "Comments")}
        {field("shares", platform === "tiktok" ? "Shares" : "Reposts")}
        {field("profileViews", "Profile views")}
      </div>
      <button disabled={pending} className="bg-brand w-full rounded-full py-2 text-sm font-medium disabled:opacity-60">
        {pending ? "Saving…" : "Save numbers"}
      </button>
      {msg && <p className={`text-sm ${msg.ok ? "text-good" : "text-danger"}`}>{msg.text}</p>}
    </form>
  );
}
