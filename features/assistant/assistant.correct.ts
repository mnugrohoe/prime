import { ownAccount, readMessage, type Named, type ReaderContext } from "./assistant.reader";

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
  const reading = ownAccount(readMessage(message, context), context.person);
  // naming the part ("ganti kategori ...") changes that part alone
  const only = has(message, "kategori|category") ? "category" : has(message, "akun|rekening|account") ? "account" : has(message, "nominal|jumlah|harga|amount") ? "amount" : has(message, "tanggal|tgl|date") ? "date" : null;
  const want = (part: string) => only === null || only === part;
  const change: Change = {};
  if (want("amount") && reading.amount.kind === "one") change.amount = reading.amount.value;
  if (want("date") && !reading.dateAssumed && reading.date.kind === "one") change.date = reading.date.value;
  if (want("account") && reading.account.kind === "one") change.account = reading.account.value;
  if (want("category") && reading.category.kind === "one") change.category = reading.category.value;
  return Object.keys(change).length > 0 ? change : null;
}

const CHANGE_WORDS = new Set(["salah", "harusnya", "ganti", "ubah", "koreksi", "revisi", "kategori", "category", "akun", "rekening", "account", "nominal", "jumlah", "harga", "amount", "tanggal", "tgl", "date"]);

/** The words that could name which entry is meant: not the correction's own, and not the new value. */
function naming(message: string, change: Change | null): Set<string> {
  // whatever follows "ke" or "jadi" is the new value: "ganti akun ke gopay" names no entry
  const head = message.toLowerCase().split(/(?<![\p{L}])(?:ke|jadi|menjadi)(?![\p{L}])/u)[0]!;
  const value = new Set((change?.account?.name ?? "").toLowerCase().split(/\s+/));
  return new Set(head.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && !CHANGE_WORDS.has(w.replace(/nya$/, "")) && !value.has(w)));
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
