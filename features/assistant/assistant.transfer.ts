import type { Draft } from "./assistant.draft";
import { ownAccount, readMessage, type Named, type ReaderContext } from "./assistant.reader";
import { casual, isCorrection } from "./assistant.words";

// A transfer between the household's own accounts ("tf ke mandiri suami dari cimb 100rb", "topup gopay dari
// bca", "bayar cc mandiri", "tarik tunai"). Money that only moves is not spending, so it is read before the
// expense rules. It counts only when the destination is one of the household's accounts: "tf ke ibu 100rb"
// stays a normal entry. Pure.

const VERB = /(?<![\p{L}\p{N}])(tf|trf|transfer|kirim|pindah(?:kan|in)?|top\s?up|isi|bayar(?=\s+(?:tagihan\s+)?(?:cc|kartu\s+kredit)(?![\p{L}])))(?![\p{L}\p{N}])/iu;
const CASH_OUT = /(?<![\p{L}\p{N}])tarik\s+(?:tunai|duit|cash|uang)(?![\p{L}\p{N}])/iu;
const TO = /(?<![\p{L}\p{N}])(?:ke|to)\s+(.+?)(?=\s+(?:dari|from|pakai|pake|via)(?![\p{L}\p{N}])|$)/iu;
const FROM = /(?<![\p{L}\p{N}])(?:dari|from|pakai|pake|via)\s+(.+?)(?=\s+(?:ke|to)(?![\p{L}\p{N}])|$)/iu;
// words that only say a transfer happened: what is left after them is the note
const PLAIN = new Set(["tf", "trf", "transfer", "kirim", "pindah", "pindahkan", "pindahin", "top", "up", "topup", "isi", "bayar", "tagihan", "tarik", "tunai", "duit", "cash", "uang", "cc", "kartu", "kredit", "ke", "to", "dari", "from", "pakai", "pake", "via"]);

export interface TransferReading {
  draft: Draft;
  /** The destinations or sources it could be, when the text fits several accounts. */
  toOptions: Named[] | null;
  fromOptions: Named[] | null;
}

/** The destination is named right after the word: an amount ends it, so a later account is never taken for it. */
function destination(message: string, context: ReaderContext): Named[] {
  const verb = VERB.exec(message);
  if (!verb) return [];
  const after = message.slice(verb.index + verb[0].length);
  // "topup gopay", "isi gopay" and "bayar cc mandiri" name the destination without "ke"
  const direct = /^(?:top|isi|bayar)/i.test(verb[1]!) ? after.split(/\s+(?:dari|from|pakai|pake|via)\s+/iu)[0] : undefined;
  const text = (TO.exec(after)?.[1] ?? direct)?.split(/\s*(?:rp\.?\s*)?\d/iu)[0]?.trim();
  if (!text) return [];
  const { account } = readMessage(text, context);
  // without "ke" the account has to come first: "isi bensin cimb" pays for petrol from CIMB
  if (!TO.test(after) && account.kind !== "none") {
    const first = casual(text).replace(/^(?:(?:tagihan|saldo|ulang)\s+)+/i, "").split(/\s+/)[0]!.toLowerCase();
    const found = account.kind === "one" ? [account.value] : account.values;
    if (!found.some((a) => a.name.toLowerCase().split(/\s+/).includes(first))) return [];
  }
  if (account.kind === "one") return [account.value];
  if (account.kind === "none") return [];
  // "mandiri suami" fits Mandiri and Mandiri CC, but names all of Mandiri only (owner's chat 2026-12-17)
  const said = new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  const whole = account.values.filter((a) => a.name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).every((w) => said.has(w)));
  return whole.length === 1 ? whole : account.values;
}

export function readTransfer(message: string, context: ReaderContext): TransferReading | null {
  if (isCorrection(message)) return null;
  const cashOut = CASH_OUT.test(message);
  const cash = context.accounts.filter((a) => a.active && /cash|tunai/i.test(a.name));
  // "tf ke mandiri" may well mean the other person's, but drawn cash lands in the writer's own wallet
  let to: Named[] = destination(message, context);
  if (cashOut && to.length === 0) {
    const mine = ownAccount({ ...readMessage("", context), account: cash.length === 1 ? { kind: "one", value: cash[0]! } : { kind: "many", values: cash } }, context.person).account;
    to = mine.kind === "one" ? [mine.value] : mine.kind === "many" ? mine.values : [];
  }
  if (to.length === 0) return null;

  const whole = readMessage(message, context);
  const fromText = cashOut ? message.replace(CASH_OUT, " ") : (FROM.exec(message)?.[1] ?? message);
  const read = readMessage(fromText, context).account;
  const taken = new Set(to.map((a) => a.appId));
  const named = read.kind === "one" ? [read.value] : read.kind === "many" ? read.values : [];
  // "tf cimb ke gopay" without "dari": both are in the text, the destination is taken out
  const sources = named.filter((a) => !(to.length === 1 && taken.has(a.appId)) && !(cashOut && cash.some((c) => c.appId === a.appId)));
  const accountWords = new Set([...named, ...to].flatMap((a) => a.name.toLowerCase().split(/\s+/)));
  const note = whole.description.split(/\s+/).filter((w) => w && !PLAIN.has(w.toLowerCase()) && !accountWords.has(w.toLowerCase())).join(" ");
  return {
    draft: {
      amount: whole.amount.kind === "one" ? whole.amount.value : null,
      date: whole.date.kind === "one" ? whole.date.value : null,
      account: sources.length === 1 ? sources[0]! : null,
      category: null,
      description: note,
      transfer: { to: to.length === 1 ? to[0]! : null },
    },
    toOptions: to.length > 1 ? to : null,
    fromOptions: sources.length > 1 ? sources : null,
  };
}
