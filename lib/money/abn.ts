import { createHash } from "node:crypto";

// Reads the "TXT" download from ABN AMRO (Internet Banking or the app: Download transactions, format TXT).
// One line per transaction, tab-separated, no header:
//   account  currency  date(yyyymmdd)  start balance  end balance  value date  amount  description
// Amounts use a decimal comma ("-34,56"). The description holds the shop or person in one of a few shapes.

export type BankLine = {
  key: string; // fingerprint, so the same line is never imported twice
  day: string; // YYYY-MM-DD
  amount: number; // negative = money out
  counterparty: string; // cleaned-up name, e.g. "Albert Heijn 1234"
  description: string; // short readable text
  raw: string;
};

/** "1.234,56" / "-34,56" / "-34.56" -> number */
export function parseAmount(text: string): number | null {
  let t = text.trim().replace(/\s/g, "").replace(/^\+/, "");
  if (!t) return null;
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function field(desc: string, name: string): string | null {
  // SEPA style: /TRTP/SEPA OVERBOEKING/IBAN/NL..../BIC/..../NAME/Jan Jansen/REMI/Huur/EREF/...
  const m = new RegExp(`/${name}/([^/]*)`).exec(desc);
  return m ? m[1].trim() : null;
}

function labelled(desc: string, name: string): string | null {
  // Older style: "SEPA Overboeking   IBAN: NL..  BIC: ..  Naam: Jan Jansen   Omschrijving: Huur"
  const m = new RegExp(`${name}:\\s*(.+?)(?:\\s{2,}|\\s+(?:IBAN|BIC|Naam|Omschrijving|Kenmerk|Machtiging|Incassant|Voor):|$)`, "i").exec(desc);
  return m ? m[1].trim() : null;
}

/** Shop or person from an ABN AMRO description. */
export function counterpartyOf(description: string): { name: string; text: string } {
  const d = description.replace(/\s+/g, " ").trim();

  if (d.startsWith("/TRTP/")) {
    const name = field(d, "NAME") ?? "";
    const remi = field(d, "REMI") ?? "";
    return { name: name || remi || "Unknown", text: remi && remi !== name ? remi : (field(d, "TRTP") ?? "") };
  }
  if (/^SEPA /i.test(d)) {
    const name = labelled(d, "Naam") ?? "";
    const text = labelled(d, "Omschrijving") ?? "";
    return { name: name || text || "Unknown", text };
  }
  // Card payment (BEA) or cash machine (GEA): "BEA, Apple Pay ALBERT HEIJN 1234,PAS123 NR:ABC, 02.01.24/12:34 AMSTERDAM"
  // or "BEA NR:ABC123 02.01.24/12.34 ALBERT HEIJN 1234,PAS123"
  const card = /^(BEA|GEA)\b/i.exec(d);
  if (card) {
    let rest = d.slice(card[0].length).replace(/^[,\s]+/, "");
    rest = rest.replace(/^(Apple Pay|Google Pay|Betaalpas|contactloos)\s*/i, "");
    rest = rest.replace(/^NR:\S+\s+\d{2}\.\d{2}\.\d{2}\/\d{2}[.:]\d{2}\s*/i, "");
    const name = rest.split(/,PAS\d+|\s+NR:/i)[0].trim();
    return { name: card[1].toUpperCase() === "GEA" ? `Cash: ${name}` : name || "Card payment", text: card[1].toUpperCase() === "GEA" ? "Cash withdrawal" : "Card payment" };
  }
  if (/^ABN AMRO Bank N\.V\./i.test(d)) return { name: "ABN AMRO", text: d.replace(/^ABN AMRO Bank N\.V\.\s*/i, "") || "Bank costs" };
  return { name: d.slice(0, 40) || "Unknown", text: "" };
}

/** Prettier capitals for shouting bank names: "ALBERT HEIJN 1234" -> "Albert Heijn 1234". */
export function tidyName(name: string): string {
  if (name !== name.toUpperCase()) return name.trim();
  return name
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\bB\.v\.\b/gi, "B.V.")
    .trim();
}

/** Key for remembered categories: lower case, without numbers, branch codes and legal forms. */
export function matchKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^cash: .*/, "cash")
    .replace(/\b(b\.?v\.?|n\.?v\.?|bv|nv)\b/g, "")
    .replace(/[0-9]+/g, "")
    .replace(/[^a-z&+ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export function parseAbnTxt(text: string): { lines: BankLine[]; skipped: number } {
  const out: BankLine[] = [];
  const seen = new Map<string, number>();
  let skipped = 0;

  for (const rawLine of text.replace(/^﻿/, "").split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const sep = rawLine.includes("\t") ? "\t" : rawLine.includes(";") ? ";" : ",";
    const cols = rawLine.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    const date = cols[2];
    const amount = parseAmount(cols[6] ?? "");
    if (cols.length < 8 || !/^\d{8}$/.test(date ?? "") || amount === null) {
      skipped++;
      continue;
    }
    const description = cols.slice(7).join(" ").trim();
    const day = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
    const cp = counterpartyOf(description);

    // Same date, amount, description and balance: the same bank line. The balance makes two identical
    // coffees on one day still count as two.
    const base = createHash("sha256").update([cols[0], date, cols[3], cols[4], cols[6], description].join("|")).digest("hex").slice(0, 32);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    out.push({ key: `abn:${base}:${n}`, day, amount, counterparty: tidyName(cp.name), description: cp.text.slice(0, 140), raw: description.slice(0, 500) });
  }
  return { lines: out, skipped };
}
