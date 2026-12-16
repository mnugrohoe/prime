import type { Draft } from "./assistant.draft";
import { readMessage, type Named, type ReaderContext } from "./assistant.reader";

// A transfer between the household's own accounts ("tf ke mandiri suami dari cimb 100rb", "topup gopay dari
// bca 50rb"). Money that only moves is not spending, so it is read before the expense rules. It counts only
// when the destination is one of the household's accounts: "tf ke ibu 100rb" stays a normal entry. Pure.

const VERB = /(?<![\p{L}\p{N}])(tf|trf|transfer|pindah(?:kan|in)?|top\s?up)(?![\p{L}\p{N}])/iu;
const TO = /(?<![\p{L}\p{N}])(?:ke|to)\s+(.+?)(?=\s+(?:dari|from|pakai|pake|via)(?![\p{L}\p{N}])|$)/iu;
const FROM = /(?<![\p{L}\p{N}])(?:dari|from|pakai|pake|via)\s+(.+?)(?=\s+(?:ke|to)(?![\p{L}\p{N}])|$)/iu;

export interface TransferReading {
  draft: Draft;
  /** The destinations or sources it could be, when the text fits several accounts. */
  toOptions: Named[] | null;
  fromOptions: Named[] | null;
}

export function readTransfer(message: string, writer: ReaderContext): TransferReading | null {
  // "tf ke mandiri" may well mean the other person's: whose account is never assumed here
  const context = { ...writer, person: null };
  const verb = VERB.exec(message);
  if (!verb) return null;
  const whole = readMessage(message, context);
  const after = message.slice(verb.index + verb[0].length);
  // "topup gopay dari bca": a top-up names its destination right after the word, without "ke"
  const toText = TO.exec(after)?.[1] ?? (/^top/i.test(verb[1]!) ? after.split(/\s+(?:dari|from|pakai|pake|via)\s+/iu)[0] : undefined);
  if (!toText) return null;
  const to = readMessage(toText, context).account;
  if (to.kind === "none") return null;
  const fromText = FROM.exec(message)?.[1] ?? message.replace(toText, " ");
  const read = readMessage(fromText, context).account;
  const taken = to.kind === "one" ? to.value.appId : null;
  const sources = (read.kind === "one" ? [read.value] : read.kind === "many" ? read.values : []).filter((a) => a.appId !== taken);
  return {
    draft: {
      amount: whole.amount.kind === "one" ? whole.amount.value : null,
      date: whole.date.kind === "one" ? whole.date.value : null,
      account: sources.length === 1 ? sources[0]! : null,
      category: null,
      description: whole.description,
      transfer: { to: to.kind === "one" ? to.value : null },
    },
    toOptions: to.kind === "many" ? to.values : null,
    fromOptions: sources.length > 1 ? sources : null,
  };
}
