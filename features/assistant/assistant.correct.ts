import { optionNamed, ownAccount, readMessage, type Named, type ReaderContext } from "./assistant.reader";

// "salah, harusnya 30rb", "ganti akun ke gopay": what to change on an entry already saved, and which one is
// meant. Only what the line says is changed. Pure.

export interface Change {
  amount?: number;
  date?: string;
  account?: Named;
  category?: Named;
}

export interface SavedRef {
  appId: string;
  description: string;
  category: string;
}

const has = (text: string, re: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${re})(?:nya)?(?![\\p{L}\\p{N}])`, "iu").test(text);

export function readChange(message: string, context: ReaderContext): Change | null {
  // "50rb bukan 40rb", "internet bukan transport": what follows "bukan" is the value being replaced
  // "bukan 2jt tapi 2750000": only what follows "tapi" is meant
  const but = /^\s*bukan\s+.+?\s(?:tapi|tp|tpi|melainkan)\s+(.+)$/iu.exec(message);
  if (but) return readChange(but[1]!, context);
  const wanted = message.replace(/(?<=\S\s+)bukan\s+(?:rp\.?\s*)?[^\s,]+(?:\s+(?:rb|ribu|k|jt|juta)(?![\p{L}]))?/giu, "");
  const reading = ownAccount(readMessage(wanted, context), context.person);
  // naming the part ("ganti kategori ...") changes that part alone
  const only = has(message, "kategori|category") ? "category" : has(message, "akun|rekening|account") ? "account" : has(message, "nominal|jumlah|harga|amount") ? "amount" : has(message, "tanggal|tgl|date") ? "date" : null;
  const want = (part: string) => only === null || only === part;
  const change: Change = {};
  if (want("amount") && reading.amount.kind === "one") change.amount = reading.amount.value;
  if (want("date") && !reading.dateAssumed && reading.date.kind === "one") change.date = reading.date.value;
  if (want("account") && reading.account.kind === "one") change.account = reading.account.value;
  if (want("category") && reading.category.kind === "one") change.category = reading.category.value;
  // "kategorinya ride": a part of a category's name, when only one fits (owner's chat 2026-12-17)
  else if (only === "category") {
    const named = optionNamed(wanted.replace(/(?<![\p{L}])(?:kategori|category)\s*(?:nya)?(?![\p{L}])/giu, " "), context.categories.filter((c) => c.active && !c.group).map((c) => ({ appId: c.appId, name: c.fullName })));
    if (named) change.category = named;
  }
  return Object.keys(change).length > 0 ? change : null;
}

const CHANGE_WORDS = new Set(["salah", "harusnya", "ganti", "ubah", "koreksi", "revisi", "kategori", "category", "akun", "rekening", "account", "nominal", "jumlah", "harga", "amount", "tanggal", "tgl", "date", "bukan", "itu", "tadi", "yang", "seharusnya", "masuk", "masukin", "masukkan", "pindahin", "pindahkan"]);

/** The words that could name which entry is meant: not the correction's own, and not the new value. */
function naming(message: string, change: Change | null): Set<string> {
  // whatever follows "ke" or "jadi" is the new value: "ganti akun ke gopay" names no entry
  // with no amount, so is what follows "harusnya": "salah harusnya makan"
  const before = change && change.amount === undefined ? "ke|jadi|menjadi|harusnya" : "ke|jadi|menjadi";
  const head = message.toLowerCase().split(new RegExp(`(?<![\\p{L}])(?:${before})(?![\\p{L}])`, "u"))[0]!;
  const value = new Set(`${change?.account?.name ?? ""} ${change?.category?.name ?? ""}`.toLowerCase().split(/\s+/));
  return new Set(head.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && !CHANGE_WORDS.has(w.replace(/nya$/, "")) && !value.has(w)));
}

/**
 * Which entry and what to change. A word that found the entry is not also a new value: "harusnya kopi 30rb"
 * changes the kopi entry's amount and leaves its category alone.
 */
export function planCorrection(message: string, context: ReaderContext, saved: (SavedRef & { group: string })[]): { target: SavedRef | "which" | null; change: Change | null } {
  const change = readChange(message, context);
  const target = targetOf(message, saved, change);
  if (!target || target === "which") return { target, change };
  const words = naming(message, change);
  const used = target.description.toLowerCase().split(/\s+/).filter((w) => words.has(w));
  if (used.length === 0) return { target, change };
  const rest = message.replace(/[\p{L}\p{N}]+/gu, (w) => (used.includes(w.toLowerCase()) ? "" : w));
  return { target, change: readChange(rest, context) };
}

/**
 * The saved entry a correction means, from those of this conversation (oldest first): the latest one whose
 * words the line repeats ("ganti nominal kopi"), else the latest of all. `group` marks items saved together;
 * with no word to tell them apart the line does not say which, and nothing is picked.
 */
export function targetOf(message: string, saved: (SavedRef & { group: string })[], change: Change | null = null): SavedRef | "which" | null {
  const said = naming(message, change);
  const named = [...saved].reverse().find((s) => s.description.toLowerCase().split(/\s+/).some((w) => said.has(w)));
  if (named) return named;
  const last = saved.at(-1);
  if (!last) return null;
  return saved.filter((s) => s.group === last.group).length > 1 ? "which" : last;
}
