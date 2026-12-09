"use server";

import { revalidatePath } from "next/cache";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";

function refresh() {
  revalidatePath("/trading");
  revalidatePath("/");
}

const num = (v: unknown) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

export type TradeInput = {
  id?: string;
  day: string;
  time?: string | null;
  accountId: string;
  instrument: "NQ" | "MNQ";
  direction: "long" | "short";
  setupId?: string | null;
  entry?: number | string | null;
  exit?: number | string | null;
  contracts: number | string;
  pnl?: number | string | null;
  rMultiple?: number | string | null;
  screenshot?: string | null;
  emotions?: string | null;
  ruleBroken: boolean;
  notes?: string | null;
  mistakeIds: string[];
};

export async function saveTrade(input: TradeInput) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day) || input.day > todayKey()) return { error: "Pick a valid date (not in the future)." };
  if (!input.accountId) return { error: "Pick an account." };
  const contracts = Math.max(1, Math.round(Number(input.contracts) || 1));
  const entry = num(input.entry);
  const exit = num(input.exit);
  let pnl = num(input.pnl);
  // No P&L typed? Work it out from entry, exit and contracts (NQ $20 / MNQ $2 per point, before fees).
  if (pnl === null && entry !== null && exit !== null) {
    const points = input.direction === "long" ? exit - entry : entry - exit;
    pnl = Math.round(points * (input.instrument === "NQ" ? 20 : 2) * contracts * 100) / 100;
  }
  if (pnl === null) return { error: "Fill in the P&L, or both entry and exit." };

  const data = {
    day: input.day,
    time: input.time && /^\d{2}:\d{2}$/.test(input.time) ? input.time : null,
    accountId: input.accountId,
    instrument: input.instrument === "NQ" ? "NQ" : "MNQ",
    direction: input.direction === "short" ? "short" : "long",
    setupId: input.setupId || null,
    entry,
    exit,
    contracts,
    pnl,
    rMultiple: num(input.rMultiple),
    screenshot: input.screenshot || null,
    emotions: input.emotions?.trim().slice(0, 200) || null,
    ruleBroken: !!input.ruleBroken,
    notes: input.notes?.trim().slice(0, 3000) || null,
  };
  const mistakes = { create: input.mistakeIds.map((mistakeId) => ({ mistakeId })) };

  if (input.id) {
    await db.tradeMistake.deleteMany({ where: { tradeId: input.id } });
    await db.trade.update({ where: { id: input.id }, data: { ...data, mistakes } });
  } else {
    await db.trade.create({ data: { ...data, mistakes } });
  }
  refresh();
  return { ok: true, pnl };
}

export async function deleteTrade(id: string) {
  const trade = await db.trade.findUnique({ where: { id } });
  if (!trade) return;
  await db.trade.delete({ where: { id } });
  if (trade.screenshot && /^[a-zA-Z0-9-]+\.(png|jpg|webp|gif)$/.test(trade.screenshot)) {
    await unlink(path.join(process.cwd(), "uploads", trade.screenshot)).catch(() => null);
  }
  refresh();
}

export type AccountInput = {
  id?: string;
  name: string;
  firm: string;
  plan?: string | null;
  size: number | string;
  startBalance: number | string;
  dailyLossLimit?: number | string | null;
  maxDrawdown: number | string;
  drawdownType: "static" | "trailing" | "eod_trailing";
  drawdownLockAt?: number | string | null;
};

export async function saveAccount(input: AccountInput) {
  const name = input.name.trim().slice(0, 60);
  const size = num(input.size);
  const startBalance = num(input.startBalance) ?? size;
  const maxDrawdown = num(input.maxDrawdown);
  if (!name || !size || !startBalance || !maxDrawdown) return { error: "Name, size, start balance and max drawdown are required." };
  const data = {
    name,
    firm: input.firm.trim().slice(0, 40) || "Prop firm",
    plan: input.plan?.trim().slice(0, 40) || null,
    size,
    startBalance,
    dailyLossLimit: num(input.dailyLossLimit),
    maxDrawdown,
    drawdownType: ["static", "trailing", "eod_trailing"].includes(input.drawdownType) ? input.drawdownType : "eod_trailing",
    drawdownLockAt: num(input.drawdownLockAt),
  };
  if (input.id) await db.tradingAccount.update({ where: { id: input.id }, data });
  else await db.tradingAccount.create({ data });
  refresh();
  return { ok: true };
}

export async function setAccountActive(id: string, active: boolean) {
  await db.tradingAccount.update({ where: { id }, data: { active } });
  refresh();
}

export async function deleteAccount(id: string) {
  await db.tradingAccount.delete({ where: { id } }).catch(() => null);
  refresh();
}

export async function addListItem(kind: "setup" | "mistake", name: string) {
  const clean = name.trim().slice(0, 60);
  if (!clean) return { error: "Name is empty." };
  const item =
    kind === "setup"
      ? await db.setup.upsert({ where: { name: clean }, create: { name: clean }, update: {} })
      : await db.mistake.upsert({ where: { name: clean }, create: { name: clean }, update: {} });
  refresh();
  return { ok: true, id: item.id, name: item.name };
}

export async function deleteListItem(kind: "setup" | "mistake", id: string) {
  if (kind === "setup") await db.setup.delete({ where: { id } }).catch(() => null);
  else await db.mistake.delete({ where: { id } }).catch(() => null);
  refresh();
}

/** Lists for the quick-add trade form. */
export async function getTradeOptions() {
  const [accounts, setups, mistakes] = await Promise.all([
    db.tradingAccount.findMany({ where: { active: true }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.setup.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.mistake.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return { accounts, setups, mistakes, today: todayKey() };
}

/** Saves the pre-trade checklist of a setup (one point per line). */
export async function saveSetupChecklist(id: string, text: string) {
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^\s*[-*•]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((l) => l.slice(0, 200));
  await db.setup.update({ where: { id }, data: { checklist: lines.length ? lines.join("\n") : null } });
  refresh();
  return { ok: true };
}
