import type { Named } from "./assistant.reader";

// What an entry belongs to besides its category and account (owner 2026-12-19, "pay Parkee" links the bill): a
// recurring bill, a debt or loan, and an analytics label. Each entry holds one of each, and each of those holds many
// entries. Read from the household's own names, never guessed: a name that fits two things links nothing. Pure.

export interface LinkBill extends Named {
  /** What paying it costs: its amount, or the last payment of a bill that varies. */
  amount: number;
  /** The amount changes every time, so it is asked with this one offered. */
  variable: boolean;
  /** Nothing is left to pay for now. */
  settled: boolean;
  category: Named | null;
  account: Named | null;
  debt: Named | null;
}

export interface LinkDebt extends Named {
  /** The category a repayment of it is saved under. */
  category: Named | null;
}

export interface LinkContext {
  bills: LinkBill[];
  debts: LinkDebt[];
  labels: Named[];
  /** Words of the account names: "bayar bca" names the account, not the bank's monthly fee. */
  accountWords: string[];
}

export interface EntryLinks {
  bill?: Named;
  debt?: Named;
  label?: Named;
}

const WORD = "(?<![\\p{L}\\p{N}])";
const END = "(?![\\p{L}\\p{N}])";
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const flat = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();
const wordsOf = (text: string) => flat(text).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && !/^\d+$/.test(w));
const holds = (text: string, phrase: string) => new RegExp(`${WORD}${escape(flat(phrase))}${END}`, "iu").test(flat(text));

const PAY = "bayar(?:in|kan)?|dibayar|membayar|byr|pay|paid|lunas(?:in|i)?|melunasi|setor";
const paying = (text: string) => new RegExp(`${WORD}(?:${PAY})${END}`, "iu").test(text);
// "udah bayar parkee belum?", "kapan bayar netflix": asked, not done
const ASKING = new RegExp(`\\?|${WORD}(?:belum|kapan|apa|apakah|berapa|brp|when|did|have|has|how|should|is|not|jangan|ingatkan|ingetin|remind|todo|to-do|tugas)${END}`, "iu");
const DEBT = new RegExp(`${WORD}(?:hutang|utang|piutang|cicilan|angsuran|pinjaman|kpr|loan|debt|mortgage)(?:nya|ku)?${END}`, "iu");

/** "payParkee" and "bayarparkee" as two words, only when what is stuck to the word is a name we know. */
export function splitPay(message: string, names: string[]): string {
  return message.replace(new RegExp(`${WORD}(bayar|byr|pay)(\\p{L}[\\p{L}\\p{N}]*)`, "giu"), (all, pay: string, rest: string) =>
    names.some((name) => flat(name).split(/[^\p{L}\p{N}]+/u)[0] === rest.toLowerCase()) ? `${pay} ${rest}` : all,
  );
}

interface Found<T> {
  item: T;
  /** Its whole name was written, not only a word of it. */
  full: boolean;
}

/** The one thing a text names: by its whole name (the longest wins), else by a word only it has. Two that fit are none. */
function named<T extends Named>(text: string, items: T[], except: string[] = []): Found<T> | null {
  const whole = items.filter((i) => holds(text, i.name)).sort((a, b) => b.name.length - a.name.length);
  if (whole.length > 0) {
    const longest = whole.filter((i) => i.name.length === whole[0]!.name.length);
    return longest.length === 1 ? { item: longest[0]!, full: true } : null;
  }
  const said = new Set(wordsOf(text));
  const skip = new Set(except.map((w) => w.toLowerCase()));
  const hits = items.filter((i) => wordsOf(i.name).some((w) => said.has(w) && !skip.has(w) && !items.some((o) => o !== i && wordsOf(o.name).includes(w))));
  return hits.length === 1 ? { item: hits[0]!, full: false } : null;
}

export type Payment =
  | { kind: "bill"; bill: LinkBill; /** The amount is taken without asking. */ sure: boolean }
  | { kind: "debt"; debt: LinkDebt };

/**
 * The bill or debt a message pays, or null. `amount` is what the message says, if anything. A bill named in full is
 * paid at its own amount when that is fixed and still due; anything less certain leaves the amount to be asked. A word of
 * its name is enough only with no amount (then it is asked) or with the bill's own amount.
 */
export function readPayment(message: string, amount: number | null, links: LinkContext): Payment | null {
  const text = splitPay(message, links.bills.map((b) => b.name));
  if (ASKING.test(text)) return null;
  const pays = paying(text);
  if (pays) {
    const found = named(text, links.bills, links.accountWords);
    if (found) {
      const { item: bill, full } = found;
      const same = amount !== null && amount === bill.amount;
      // a word of the name with another amount, or a fixed bill already paid with another amount, is some other purchase
      if (amount === null || same || (full && (bill.variable || !bill.settled))) {
        return { kind: "bill", bill, sure: amount !== null || (full && !bill.variable && !bill.settled) };
      }
    }
  }
  if ((pays || amount !== null) && DEBT.test(text)) {
    const found = named(text, links.debts, links.accountWords);
    if (found) return { kind: "debt", debt: found.item };
  }
  return null;
}

/** A label whose whole name is in the text, with no mark ("jajan adek es krim 10rb"). The longest wins; two that fit are none. */
export function nameInText(message: string, labels: Named[]): Named | null {
  const found = named(message, labels);
  return found?.full ? found.item : null;
}

/** "#jajan adek" or "label renovasi": the label, and the message without it so its words are not read as a purchase. */
export function readLabel(message: string, labels: Named[]): { label: Named; rest: string } | null {
  const ways = labels.flatMap((label) => {
    const parts = flat(label.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const own = wordsOf(label.name).filter((w) => !labels.some((o) => o !== label && wordsOf(o.name).includes(w)));
    return [parts.map(escape).join("[^\\p{L}\\p{N}]*"), ...own.map(escape)].map((way) => ({ label, way }));
  });
  for (const { label, way } of ways.sort((a, b) => b.way.length - a.way.length)) {
    const at = new RegExp(`(?:#\\s?|${WORD}(?:label|tag)\\s+)${way}${END}`, "iu");
    if (at.test(message)) return { label, rest: message.replace(at, " ").replace(/\s+/g, " ").trim() };
  }
  return null;
}

const LINK = /^\s*(?:link(?:kan|in)?|hubungkan|hubungin|kaitkan|tautkan|sambungkan)(?![\p{L}])/iu;
const UNLINK = /^\s*(?:unlink|(?:lepas(?:kan|in)?|hapus|remove)\s+(?:link|tautan|kaitan|hubungan)(?:nya)?)(?![\p{L}])/iu;
export const isUnlink = (message: string) => UNLINK.test(message);
/** "link ke parkee", "hubungkan kopi ke #renovasi", "lepas link": about the links of an entry already saved. */
export const isLinking = (message: string) => LINK.test(message) || isUnlink(message);

/** What a "link ... ke ..." line points at. A label may be named with or without its mark; the bill wins over the debt it pays. */
export function readLinkTarget(message: string, links: LinkContext): { links: EntryLinks; item: string } | null {
  const body = message.replace(LINK, " ").trim();
  // what stands before "ke" names the entry, what stands after it names the thing
  const cut = /^(.*?)(?:^|\s)(?:ke|to|dengan|sama|with)\s+(.+)$/iu.exec(body);
  const [item, target] = cut ? [cut[1]!.trim(), cut[2]!] : ["", body];
  const label = readLabel(target, links.labels)?.label;
  if (label) return { links: { label }, item };
  const bill = named(target, links.bills)?.item;
  const debt = named(target, links.debts)?.item;
  const plain = named(target, links.labels)?.item;
  if (bill) return { links: { bill: { appId: bill.appId, name: bill.name }, ...(bill.debt ? { debt: bill.debt } : {}) }, item };
  if (debt) return { links: { debt: { appId: debt.appId, name: debt.name } }, item };
  return plain ? { links: { label: plain }, item } : null;
}

/** The names to show: "Parkee", "Netflix, Renovasi". */
export const linkNames = (links: EntryLinks | undefined): string => [links?.bill, links?.debt, links?.label].flatMap((l) => (l ? [l.name] : [])).join(", ");
