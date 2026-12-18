import type { ReaderContext } from "./assistant.reader";

// The shape of a message (owner 2026-12-18): how it is typed, with the words replaced by what they are. "kopi 25rb cash" is
// `CAT AMT ACC`, "saldo cimb" is `ASK ACC`. A shape holds no word and no figure, so it can be counted and kept without
// keeping anyone's text. The dictionary reads a message more safely when its shape is a known one; a shape that mixes
// kinds (a question that carries an amount, mostly words nobody taught) goes to the model at once instead of to a
// dictionary guess that can mistake it for a neighbour. Pure.

export type ShapeToken = "AMT" | "ACC" | "CAT" | "DATE" | "ASK" | "WHY" | "FIX" | "ADD" | "NUM" | "W";

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const AMOUNT = /^(?:rp\.?)?\d[\d.,]*(?:rb|ribu|rebu|k|jt|juta|mio)?$/u;
const UNIT = /^(?:rb|ribu|rebu|k|jt|juta|mio|rp)$/u;
const DATE = /^(?:kemarin|kemaren|tadi|barusan|hari|ini|lusa|besok|tgl|tanggal|minggu|senin|selasa|rabu|kamis|jumat|sabtu|jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des|januari|februari|maret|april|juni|juli|agustus|september|oktober|november|desember|today|yesterday)$/u;
const ASK = /^(?:saldo|sisa|tinggal|jatah|tagihan|budget|anggaran|todo|tugas|pengeluaran|pemasukan|riwayat|history|mutasi|daftar|list|lihat|show|berapa|total|balance|bills|spending|utang|hutang)$/u;
const WHY = /^(?:kenapa|mengapa|why|saran|advice|suggest|bandingkan|dibandingkan|dibanding|compare|versus|vs|gimana|bagaimana|how|should|apakah|apa|bisa|tolong)$/u;
const FIX = /^(?:ganti|ubah|harusnya|salah|batal|batalin|cancel|hapus|hapusin|ga|gak|nggak|jadi|bukan|maksudnya|revisi|koreksi)$/u;
const ADD = /^(?:beli|bayar|bayarin|catat|input|tambah|tambahin|transfer|tf|isi|topup|jajan|belanja|dapat|dapet|terima|gaji)$/u;

/** The words that name this household's accounts and categories, for telling `ACC` and `CAT` from other words. */
export function namesOf(context: ReaderContext): { accounts: Set<string>; categories: Set<string> } {
  const words = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);
  return {
    accounts: new Set(context.accounts.filter((a) => a.active).flatMap((a) => words(a.name))),
    categories: new Set(context.categories.filter((c) => c.active).flatMap((c) => [...words(c.name), ...c.keywords.flatMap(words)])),
  };
}

/** One class per word, in the order typed; a number and its unit ("25 rb") count once, and unknown words in a row once. */
export function shapeOf(message: string, context: ReaderContext): ShapeToken[] {
  const { accounts, categories } = namesOf(context);
  const tokens = fold(message).split(/[\s,;:!?()]+/u).filter(Boolean);
  const out: ShapeToken[] = [];
  const push = (token: ShapeToken) => {
    if (token === "W" && out.at(-1) === "W") return;
    out.push(token);
  };
  tokens.forEach((raw, i) => {
    const word = raw.replace(/^[.'"]+|[.'"]+$/gu, "");
    if (!word) return;
    if (UNIT.test(word) && (out.at(-1) === "AMT" || out.at(-1) === "NUM")) {
      out[out.length - 1] = "AMT";
      return;
    }
    if (AMOUNT.test(word)) {
      const next = tokens[i + 1] ?? "";
      const bare = /^\d{1,3}$/.test(word) && !UNIT.test(next);
      push(/[a-z]$/.test(word) || /[.,]\d{3}/.test(word) || word.length > 3 || UNIT.test(next) ? "AMT" : bare ? "NUM" : "AMT");
      return;
    }
    if (DATE.test(word)) return push("DATE");
    if (ASK.test(word)) return push("ASK");
    if (WHY.test(word)) return push("WHY");
    if (FIX.test(word)) return push("FIX");
    if (ADD.test(word)) return push("ADD");
    if (accounts.has(word)) return push("ACC");
    if (categories.has(word)) return push("CAT");
    push("W");
  });
  return out;
}

/**
 * What a typing pattern takes off the dictionary's score for an entry (never a hard rule: the score decides, the model is asked
 * below 80). Each reason is a mix the keyword rules can take for a neighbour:
 * - `question_with_amount` (-30): a question word beside an amount ("kenapa kopi 25rb"): an entry, or a question about one?
 * - `ask_and_add` (-15): a lookup word and a buying word in one entry ("bayar tagihan listrik 300rb").
 * - `mixed_routes` (-30): the message reads as an entry and as a question at once.
 * A plain `CAT AMT ACC` loses nothing. Questions and to-dos are not scored here: they have their own routes.
 */
export function patternPenalty(shape: ShapeToken[], routeKinds: string[]): { points: number; reasons: string[] } {
  if (routeKinds[0] !== "transaction") return { points: 0, reasons: [] };
  const has = (t: ShapeToken) => shape.includes(t);
  const reasons: string[] = [];
  let points = 0;
  if (has("WHY") && has("AMT")) {
    points -= 30;
    reasons.push("question_with_amount");
  }
  if (has("ASK") && has("ADD")) {
    points -= 15;
    reasons.push("ask_and_add");
  }
  if (new Set(routeKinds).size > 1) {
    points -= 30;
    reasons.push("mixed_routes");
  }
  return { points, reasons };
}

/** The shape as one line, `CAT AMT ACC`: what is counted and kept. */
export const signature = (shape: ShapeToken[]) => shape.join(" ");
