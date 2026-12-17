import { calendarDate, toIsoDay } from "@/lib/dates";
import type { LearnedKeywords } from "@/features/categories";
import { TOP, top } from "./assistant.rules";
import { readPeriod, type Period } from "./assistant.period";
import { guessWord } from "./assistant.spell";
import { casual, fixTypos, isCorrection, stripTradeWords } from "./assistant.words";

// The dictionary reader (C3, Q120): reads a chat message with the household's own words before any model
// is asked. Amount (`25rb`, `1,5jt`, `Rp 25.000`), date (`kemarin`, `3 hari lalu`, `tgl 12`, `12/12`),
// account (its name, or a word only it has) and category (its keywords and name, then the learned words)
// are taken from the text, in Indonesian and English. What is read is never a guess: a word that fits two
// accounts or two categories is "many", and a missing one is "none". `decide` then says whether the
// message can be saved as it is, and `brief` writes the few lines a model needs for what is left, so the
// model is not sent the lists. Pure; the category rules come in through the context.

export type Slot<T> = { kind: "one"; value: T } | { kind: "many"; values: T[] } | { kind: "none" };

export interface Named {
  appId: string;
  name: string;
}

export interface ReaderCategory extends Named {
  type: string;
  active: boolean;
  keywords: string[];
  /** True for a group: it is never picked, its children are. */
  group: boolean;
  /** "Parent › Child", for the options shown. */
  fullName: string;
}

export interface ReaderContext {
  /** Today in the member's time zone. */
  today: Date;
  accounts: (Named & { active: boolean; currency?: string; remarks?: string | null })[];
  categories: ReaderCategory[];
  learned: LearnedKeywords;
  /** Who is writing (Suami, Istri…): "cash" means their own when only the person tells two accounts apart. */
  person?: string | null;
}

export interface Reading {
  amount: Slot<number>;
  date: Slot<string>;
  /** True when no date was said and today is used. */
  dateAssumed: boolean;
  account: Slot<Named>;
  category: Slot<Named>;
  /** What is left of the message once amount, date and account are taken out. */
  description: string;
  /** A number under a thousand with no unit ("kopi 50"): perhaps thousands were meant, so it is asked. */
  small?: number;
  /** What a mistyped word most likely meant: offered first when asked, never saved by itself. */
  guess?: { account?: Named; category?: Named };
}

const WORD = "(?<![\\p{L}\\p{N}])";
const END = "(?![\\p{L}\\p{N}])";
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phraseIn = (text: string, phrase: string) => new RegExp(`${WORD}${escape(phrase)}${END}`, "iu").test(text);

/* ---------------------------------------- amount ---------------------------------------- */

const UNITS: Record<string, number> = { rb: 1e3, ribu: 1e3, rebu: 1e3, k: 1e3, jt: 1e6, juta: 1e6, mio: 1e6 };

/** `25.000`, `25,000`, `1,5`, `1.5` → a number: three digits after the only mark kinds are thousands. */
function parseNumber(token: string): number | null {
  if (/^\d+$/.test(token)) return Number(token);
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(token)) return Number(token.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(token)) return Number(token.replace(/,/g, ""));
  if (/^\d{1,3}([.,]\d{3})+$/.test(token)) return Number(token.replace(/[.,]/g, ""));
  if (/^\d+[.,]\d{1,2}$/.test(token)) return Number(token.replace(",", "."));
  return null;
}

// "Rp25.000" has the digits right after the letters, so the word boundary sits before "Rp" and not before the digits
const AMOUNT = new RegExp(`(?:${WORD}(rp)\\.?\\s*|${WORD})(\\d[\\d.,]*)\\s*(rb|ribu|rebu|k|jt|juta|mio)?${END}`, "giu");

// "1jt500rb": a million and some thousands written together
// spaced too (owner 2026-12-17): "1jt 500rb" and "2jt 750" (three bare digits); "1jt 2 orang" stays a million, and
// two items have a word between ("servis 1jt oli 500rb")
const COMPOUND = new RegExp(`${WORD}(\\d+(?:[.,]\\d+)?)\\s*(?:jt|juta)(?:(\\d{1,3})\\s*(?:rb|ribu|k)?|\\s+(\\d{1,3})\\s*(?:rb|ribu|rebu|k)(?![\\p{L}])|\\s+(\\d{3})(?!\\d)(?!\\s*(?:rb|ribu|rebu|k|jt|juta|mio)(?![\\p{L}])))${END}`, "giu");
// "kopi25rb": a number glued to the word before it counts only with a unit, so "bca2" is never an amount
const GLUED = /(?<=\p{L})(\d[\d.,]*)\s*(rb|ribu|rebu|jt|juta|k|mio)(?![\p{L}\p{N}])/giu;

/** The amounts a text names: with Rp or a unit, or from a thousand up. Small bare numbers ("2 orang") are not amounts. */
function readAmounts(text: string): { values: number[]; spans: [number, number][] } {
  const values: number[] = [];
  const spans: [number, number][] = [];
  const add = (value: number, start: number, end: number) => {
    if (!values.includes(value)) values.push(value);
    spans.push([start, end]);
  };
  let rest = text;
  for (const m of text.matchAll(COMPOUND)) {
    const millions = parseNumber(m[1]!);
    if (millions === null) continue;
    add(Math.round((millions * 1e6 + Number(m[2] ?? m[3] ?? m[4]) * 1e3) * 100) / 100, m.index!, m.index! + m[0].length);
    rest = cut(rest, [[m.index!, m.index! + m[0].length]]);
  }
  for (const m of rest.matchAll(AMOUNT)) {
    const base = parseNumber(m[2]!.replace(/[.,]+$/, ""));
    if (base === null) continue;
    const unit = m[3] ? UNITS[m[3].toLowerCase()]! : 1;
    const value = Math.round(base * unit * 100) / 100;
    if (!m[1] && !m[3] && value < 1000) continue;
    add(value, m.index!, m.index! + m[0].length);
  }
  for (const m of rest.matchAll(GLUED)) {
    const base = parseNumber(m[1]!.replace(/[.,]+$/, ""));
    if (base === null) continue;
    add(Math.round(base * UNITS[m[2]!.toLowerCase()]! * 100) / 100, m.index!, m.index! + m[0].length);
  }
  return { values, spans };
}

// a bare small number that is an amount, not a count of something
const COUNTED = "orang|org|pcs|porsi|liter|ltr|kg|gram|gr|x|bungkus|bks|buah|bh|biji|gelas|cup|botol|box|pack|hari|minggu|bulan|tahun|jam|km|gb|lembar|ekor|ikat|kali|th|st|nd|rd";
const SMALL = new RegExp(`(?<![\\p{L}\\p{N}.,/-])([1-9]\\d{0,2})(?![\\p{L}\\p{N}.,/-])(?!\\s*(?:${COUNTED})(?![\\p{L}]))`, "giu");

/** The one number under a thousand a message could mean as its amount, and where it stands. From 5 up: "kopi 2" is a count. */
function readSmall(text: string): { value: number; span: [number, number] } | null {
  const found = [...text.matchAll(SMALL)].filter((m) => Number(m[1]) >= 5);
  if (found.length !== 1) return null;
  return { value: Number(found[0]![1]), span: [found[0]!.index!, found[0]!.index! + found[0]![0].length] };
}

/* ----------------------------------------- date ----------------------------------------- */

interface DatePattern {
  re: RegExp;
  at: (m: RegExpMatchArray, today: Date) => Date | null;
}

const ago = (today: Date, days: number) => calendarDate(today.getUTCFullYear(), today.getUTCMonth() + 1, today.getUTCDate() - days);

/** A day of this month, or of the last one when it is still to come. Null when the month lacks it. */
function dayOfMonth(today: Date, day: number, month?: number, year?: number): Date | null {
  if (day < 1 || day > 31) return null;
  let y = year ?? today.getUTCFullYear();
  let mo = month ?? today.getUTCMonth() + 1;
  if (month === undefined) {
    if (day > today.getUTCDate()) {
      mo -= 1;
      if (mo === 0) {
        mo = 12;
        y -= 1;
      }
    }
  } else if (month < 1 || month > 12) return null;
  const date = calendarDate(y, mo, day);
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === day ? date : null;
}

const MONTHS = "jan(?:uari)?|january|feb(?:ruari)?|february|mar(?:et)?|march|apr(?:il)?|mei|may|jun(?:i)?|june|jul(?:i)?|july|agu(?:stus)?|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?";
const MONTH_STARTS = ["jan", "feb", "mar", "apr", "mei", "may", "jun", "jul", "agu", "aug", "sep", "okt", "oct", "nov", "des", "dec"];
const MONTH_NUMBER: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };

/** "12 des", "des 12", "3 May 2026". With no year, a day still to come means last year, as "tgl 20" means last month. */
function monthDay(today: Date, day: number, name: string, year?: string): Date | null {
  const month = MONTH_NUMBER[MONTH_STARTS.find((m) => name.toLowerCase().startsWith(m)) ?? ""];
  if (!month) return null;
  const y = year ? Number(year) : today.getUTCFullYear();
  const date = dayOfMonth(today, day, month, y);
  if (date && !year && date.getTime() > today.getTime()) return dayOfMonth(today, day, month, y - 1);
  return date;
}

const WEEKDAYS: Record<string, number> = {
  "hari minggu": 0,
  senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6,
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};

/** The latest such weekday on or before today; "last monday" and "senin lalu" mean strictly before today. */
function weekday(today: Date, target: number, before: boolean): Date {
  let back = (today.getUTCDay() - target + 7) % 7;
  if (before && back === 0) back = 7;
  return ago(today, back);
}

const DATES: DatePattern[] = [
  { re: new RegExp(`${WORD}(\\d{4})-(\\d{2})-(\\d{2})${END}`, "gu"), at: (m, t) => dayOfMonth(t, +m[3]!, +m[2]!, +m[1]!) },
  { re: new RegExp(`${WORD}(\\d{1,2})/(\\d{1,2})/(\\d{4})${END}`, "gu"), at: (m, t) => dayOfMonth(t, +m[1]!, +m[2]!, +m[3]!) },
  { re: new RegExp(`${WORD}(\\d{1,2})/(\\d{1,2})${END}`, "gu"), at: (m, t) => dayOfMonth(t, +m[1]!, +m[2]!) },
  { re: new RegExp(`${WORD}(\\d{1,3})\\s*(?:hari lalu|hari yang lalu|hari yg lalu|hr lalu|hr yang lalu|hr yg lalu|days? ago)${END}`, "giu"), at: (m, t) => ago(t, +m[1]!) },
  // "senin kemaren" is that Monday, so the weekday is read before "kemaren" alone
  { re: new RegExp(`${WORD}(last\\s+)?(?:hari\\s+)?(${Object.keys(WEEKDAYS).join("|")})(\\s+(?:lalu|kemarin|kemaren))?${END}`, "giu"), at: (m, t) => weekday(t, WEEKDAYS[m[2]!.toLowerCase()]!, !!(m[1] || m[3])) },
  { re: new RegExp(`${WORD}(?:kemarin lusa|kemaren lusa|day before yesterday)${END}`, "giu"), at: (_m, t) => ago(t, 2) },
  { re: new RegExp(`${WORD}(?:kemarin|kemaren|kmrn|semalam|semalem|(?:tadi|td)\\s+(?:malam|malem)|yesterday)${END}`, "giu"), at: (_m, t) => ago(t, 1) },
  { re: new RegExp(`${WORD}(?:hari ini|today|(?:tadi|td)(?:\\s+(?:pagi|siang|sore))?)${END}`, "giu"), at: (_m, t) => ago(t, 0) },
  // "last week" is not a day: the date stays open and the bot asks
  { re: new RegExp(`${WORD}(?:minggu lalu|seminggu lalu|minggu kemarin|minggu yang lalu|last week)${END}`, "giu"), at: () => null },
  { re: new RegExp(`${WORD}(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})\\.?(?:\\s+(\\d{4}))?${END}`, "giu"), at: (m, t) => monthDay(t, +m[1]!, m[2]!, m[3]) },
  { re: new RegExp(`${WORD}(${MONTHS})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?${END}`, "giu"), at: (m, t) => monthDay(t, +m[2]!, m[1]!, m[3]) },
  { re: new RegExp(`${WORD}(?:tgl|tanggal|on the)\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?${END}`, "giu"), at: (m, t) => dayOfMonth(t, +m[1]!) },
];

function readDates(text: string, today: Date): { days: string[]; spans: [number, number][] } {
  const days: string[] = [];
  const spans: [number, number][] = [];
  for (const { re, at } of DATES) {
    for (const m of text.matchAll(re)) {
      const start = m.index!;
      const end = start + m[0].length;
      // a longer pattern already took this text ("12/12/2026" holds "12/12")
      if (spans.some(([a, b]) => start < b && end > a)) continue;
      spans.push([start, end]);
      const date = at(m, today);
      if (date) {
        const iso = toIsoDay(date);
        if (!days.includes(iso)) days.push(iso);
      }
    }
  }
  return { days, spans };
}

/* ------------------------------------ names and keywords ------------------------------------ */

function slot<T>(values: T[]): Slot<T> {
  return values.length === 0 ? { kind: "none" } : values.length === 1 ? { kind: "one", value: values[0]! } : { kind: "many", values };
}

/**
 * The item whose phrases the text holds, scored by the letters matched: the full name beats a word of it.
 * Two items with the best score are "many". `shared` phrases (a word two accounts both have) match both.
 */
function best<T>(text: string, items: { item: T; phrases: string[] }[]): { found: T[]; phrase: string | null } {
  let top = 0;
  let found: T[] = [];
  let phrase: string | null = null;
  const matched = new Map<T, [number, number][]>();
  for (const { item, phrases } of items) {
    let score = 0;
    let longest = "";
    const spans: [number, number][] = [];
    for (const p of phrases) {
      if (!p) continue;
      for (const m of text.matchAll(new RegExp(`${WORD}${escape(p)}${END}`, "giu"))) spans.push([m.index!, m.index! + m[0].length]);
      if (phraseIn(text, p)) {
        score += p.length;
        if (p.length > longest.length) longest = p;
      }
    }
    if (score === 0) continue;
    matched.set(item, spans);
    if (score > top) {
      top = score;
      found = [item];
      phrase = longest;
    } else if (score === top) found.push(item);
  }
  // another item matched in a different place of the text ("kopi dan bensin") is a second reading, not a lesser one;
  // only a match inside the winner's own words ("indomaret" inside "indomaret point") is outscored
  const taken = found.flatMap((item) => matched.get(item) ?? []);
  for (const [item, spans] of matched) {
    if (found.includes(item)) continue;
    if (spans.some(([a, b]) => !taken.some(([x, y]) => a < y && b > x))) found.push(item);
  }
  return { found, phrase };
}

const words = (name: string) => name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);

const PERSON_WORDS = ["suami", "istri", "bersama", "kids"];

/** Of accounts that differ by whose they are, the writer's own; otherwise all of them stay. */
// Only for a new entry: a question, a sum or a transfer's destination must keep every account it names.
export function ownAccount(reading: Reading, person?: string | null): Reading {
  const mine = person?.toLowerCase();
  if (reading.account.kind !== "many" || !mine) return reading;
  const found = reading.account.values;
  const whose = found.map((a) => words(a.name).find((w) => PERSON_WORDS.includes(w)));
  if (whose.some((w) => !w) || whose.filter((w) => w === mine).length !== 1) return reading;
  return { ...reading, account: { kind: "one", value: found[whose.indexOf(mine)]! } };
}

function readAccount(text: string, accounts: ReaderContext["accounts"]): { slot: Slot<Named>; phrase: string | null } {
  const active = accounts.filter((a) => a.active);
  const items = active.map((a) => {
    const full = a.name.trim().toLowerCase();
    // a word of the name stands for the account only when it is in no other active account's name
    const own = words(a.name).filter((w) => !active.some((o) => o !== a && words(o.name).includes(w)));
    // a word two accounts share still points at both, so "bca" alone is "many", not a guess
    const shared = words(a.name).filter((w) => !own.includes(w));
    return { item: { appId: a.appId, name: a.name }, phrases: [full, ...own, ...shared] };
  });
  const { found, phrase } = best(text, items);
  return { slot: slot(found), phrase };
}

function readCategory(text: string, categories: ReaderContext["categories"], learned: LearnedKeywords): Slot<Named> {
  // money coming back is never the expense its words name: only an income category may match
  const back = has(text, "refund|cashback|kembalian");
  const usable = categories.filter((c) => c.active && !c.group && (c.type === "INCOME" || (!back && c.type === "EXPENSE")));
  const items = usable.map((c) => ({
    item: { appId: c.appId, name: c.fullName },
    phrases: [...c.keywords.map((k) => k.trim().toLowerCase()), c.name.trim().toLowerCase()],
  }));
  const { found } = best(text, items);
  if (found.length > 0) return slot(found);
  // no keyword or name: the words the household's own entries tie to a category
  let hit: { category: string; count: number; length: number } | null = null;
  const byId = new Map(usable.map((c) => [c.appId, c]));
  for (const word of new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3))) {
    const learnedHit = learned[word];
    if (!learnedHit || !byId.has(learnedHit.category)) continue;
    if (!hit || learnedHit.count > hit.count || (learnedHit.count === hit.count && word.length > hit.length)) {
      hit = { category: learnedHit.category, count: learnedHit.count, length: word.length };
    }
  }
  const category = hit && byId.get(hit.category);
  return category ? { kind: "one", value: { appId: category.appId, name: category.fullName } } : { kind: "none" };
}

/** The words the household uses, with how often: accounts, categories, keywords and the learned ones. */
function vocabulary(context: ReaderContext): Map<string, number> {
  const known = new Map<string, number>();
  const add = (text: string, count: number) => words(text).forEach((w) => known.set(w, Math.max(known.get(w) ?? 0, count)));
  for (const a of context.accounts) if (a.active) add(a.name, 10);
  for (const c of context.categories) if (c.active) for (const text of [c.name, ...c.keywords]) add(text, 5);
  for (const [word, learned] of Object.entries(context.learned)) add(word, learned.count);
  return known;
}

/** The account or category the text would name with its slips put right. */
function guessed(text: string, context: ReaderContext, account: Slot<Named>, category: Slot<Named>): Reading["guess"] {
  if (account.kind !== "none" && category.kind !== "none") return undefined;
  const known = vocabulary(context);
  const fixed = text.replace(/\p{L}{3,}/gu, (word) => guessWord(word, known) ?? word);
  if (fixed === text) return undefined;
  const found: NonNullable<Reading["guess"]> = {};
  const a = account.kind === "none" ? readAccount(fixed, context.accounts).slot : null;
  const c = category.kind === "none" ? readCategory(fixed, context.categories, context.learned) : null;
  if (a?.kind === "one") found.account = a.value;
  if (c?.kind === "one") found.category = c.value;
  return found.account || found.category ? found : undefined;
}

/* ------------------------------------------ reading ------------------------------------------ */

const FILLER = /(?<![\p{L}\p{N}])(?:an|duit|via|pakai|pake|pakek|dengan|using|with|from|dari|di|on|rp|tgl|tanggal)(?![\p{L}\p{N}])/giu;

/** Blanks the spans with spaces of the same length, so the positions of everything else stay valid. */
function cut(text: string, spans: [number, number][]): string {
  let out = text;
  for (const [a, b] of spans) out = out.slice(0, a) + " ".repeat(b - a) + out.slice(b);
  return out;
}

/** What a message says about one transaction. Nothing is invented: what is not there is "none". */
export function readMessage(message: string, context: ReaderContext): Reading {
  const text = casual(message.trim());
  const dates = readDates(text, context.today);
  const amounts = readAmounts(cut(text, dates.spans));
  const account = readAccount(text, context.accounts);
  const category = readCategory(text, context.categories, context.learned);
  // rupiah only: another currency really does have amounts this small
  const rupiah = account.slot.kind !== "one" || (context.accounts.find((a) => a.appId === (account.slot as { value: Named }).value.appId)?.currency ?? "IDR") === "IDR";
  let values = amounts.values;
  let small: number | undefined;
  const taken = [...amounts.spans];
  if (rupiah && values.length === 1 && values[0]! < 1000) [small, values] = [values[0], []];
  else if (rupiah && values.length === 0) {
    const bare = readSmall(cut(text, dates.spans));
    if (bare) {
      small = bare.value;
      taken.push(bare.span);
    }
  }
  const left = cut(text, [...dates.spans, ...taken]);
  let description = left.replace(FILLER, " ");
  if (account.phrase) description = description.replace(new RegExp(`${WORD}${escape(account.phrase)}${END}`, "giu"), " ");
  // a preposition left hanging once its account or day is gone ("gaji ke") says nothing
  description = stripTradeWords(description.replace(/\?+/g, " ").replace(/\s+/g, " ").trim().replace(/(?:\s+(?:ke|buat|untuk))+$/i, ""));
  const guess = guessed(text, context, account.slot, category);
  return {
    ...(guess ? { guess } : {}),
    amount: slot(values),
    ...(small === undefined ? {} : { small }),
    // a date was said but is not a real day ("31/02"): none, never today
    date: dates.spans.length === 0 ? { kind: "one", value: toIsoDay(context.today) } : slot(dates.days),
    dateAssumed: dates.spans.length === 0,
    account: account.slot,
    category,
    description,
  };
}

/* ------------------------------------------ deciding ------------------------------------------ */

export type Field = "amount" | "date" | "account" | "category";

export interface Gap {
  field: Field;
  reason: "none" | "many";
  /** The readings it could be, cut to a few. */
  options: string[];
}

export type Decision =
  | { action: "save"; amount: number; date: string; account: Named; category: Named; description: string }
  | { action: "unclear"; gaps: Gap[] };

/**
 * Clear and complete (Q115): one amount, one date, one account and one category, each read from the text
 * with a single reading. An unsaid date is today. Anything else is a gap, and `gaps` lists each.
 */
export function decide(reading: Reading): Decision {
  const gaps: Gap[] = [];
  const check = <T>(field: Field, s: Slot<T>, label: (v: T) => string) => {
    if (s.kind === "one") return;
    gaps.push({ field, reason: s.kind, options: s.kind === "many" ? top(s.values.map(label)).rows : [] });
  };
  check("amount", reading.amount, String);
  check("date", reading.date, (d) => d);
  check("account", reading.account, (a) => a.name);
  check("category", reading.category, (c) => c.name);
  if (gaps.length > 0 || reading.amount.kind !== "one" || reading.date.kind !== "one" || reading.account.kind !== "one" || reading.category.kind !== "one") {
    return { action: "unclear", gaps };
  }
  return {
    action: "save",
    amount: reading.amount.value,
    date: reading.date.value,
    account: reading.account.value,
    category: reading.category.value,
    description: reading.description,
  };
}

/**
 * The few lines a model gets for an unclear message (Q119, Q120): the message, what the dictionary read,
 * and each gap with its options. Never the lists of accounts and categories. A gap with no options says
 * so, and the model may name one; the name is matched again to a real account or category before a save.
 */
export function brief(message: string, reading: Reading, gaps: Gap[]): string {
  const known: string[] = [];
  if (reading.amount.kind === "one") known.push(`amount=${reading.amount.value}`);
  if (!reading.dateAssumed && reading.date.kind === "one") known.push(`date=${reading.date.value}`);
  if (reading.account.kind === "one") known.push(`account=${reading.account.value.name}`);
  if (reading.category.kind === "one") known.push(`category=${reading.category.value.name}`);
  const missing = gaps.map((g) => (g.options.length > 0 ? `${g.field}: one of ${g.options.slice(0, TOP).join(" | ")}` : `${g.field}: not found`));
  return [`msg: ${message.trim()}`, known.length ? `read: ${known.join("; ")}` : "read: nothing", `need: ${missing.join("; ")}`].join("\n");
}

/* ------------------------------------- questions and to-dos ------------------------------------- */

export type Route =
  | { kind: "tool"; tool: "get_balances"; input: { account?: string; accounts?: string[] } }
  | { kind: "tool"; tool: "get_spending"; input: { category?: string; accounts?: string[] } & Partial<Period> }
  | { kind: "tool"; tool: "recent_transactions"; input: { category?: string; account?: string } & Partial<Period> }
  | { kind: "tool"; tool: "get_budget_left"; input: { category?: string } & Partial<Period> }
  | { kind: "tool"; tool: "get_bills_due"; input: Record<string, never> }
  | { kind: "tool"; tool: "get_todos"; input: { scope: "mine" | "all" } }
  | { kind: "tool"; tool: "add_todo"; input: { title: string } }
  | { kind: "transaction"; reading: Reading }
  | { kind: "smalltalk"; topic: "hello" | "thanks" | "help" };

// the whole line has to be small talk: "makasih, saldo cimb" is a question
const TALK: { topic: "hello" | "thanks" | "help"; re: RegExp }[] = [
  { topic: "hello", re: /^\s*(?:halo+|hai+|hi|hello|(?:selamat\s+)?(?:pagi|siang|sore|malam))(?:\s+(?:prime|bot|kak))?[\s!.,]*$/i },
  { topic: "thanks", re: /^\s*(?:(?:ok|oke|okay|sip|siap|mantap)[\s,]*)?(?:ok|oke|okay|sip|siap|mantap|makasi+h?|terima\s*kasih|thanks?|thank you|thx)(?:\s+(?:ya+|yaa|banyak|kak))*[\s!.,]*$/i },
  { topic: "help", re: /^\s*(?:help|bantuan|cara pakai|(?:kamu\s+)?bisa (?:apa|ngapain)(?:\s+(?:aja|saja))?|what can you do)[\s!.?]*$/i },
];

const TODO_ADD = /^\s*(?:todo|to-do|to do|tugas|ingatkan(?: saya| aku)?|ingetin(?: saya| aku)?|remind me to)\s*[:\-]?\s+(.{2,200})$/iu;
const has = (text: string, re: string) => new RegExp(`${WORD}(?:${re})${END}`, "iu").test(text);

/** Question words per tool, in the order a tool is tried when the message names only one. */
const QUESTIONS: { tool: "get_bills_due" | "get_budget_left" | "get_balances" | "get_spending" | "get_todos"; words: string }[] = [
  { tool: "get_bills_due", words: "tagihan|cicilan|bills?|jatuh tempo|due|belum (?:di ?)?bayar" },
  { tool: "get_budget_left", words: "budget|anggaran|sisa (?:dana|jatah)(?= +\\p{L}{3,})|over|overbudget|melebihi|kelebihan|jebol" },
  { tool: "get_balances", words: "saldo|balances?|sisa uang|sisa duit|duit(?:ku| gue| gw| saya| aku)? sisa|isi dompet|uang saya|cek tabungan|lihat tabungan|tabungan(?:ku| gue| gw| saya| aku)? berapa" },
  { tool: "get_spending", words: "pemakaian|terpakai|pengeluaran|spending|spent|spend|habis berapa|abis berapa|keluar berapa|udah keluar|boncos|menguras|terboros|boros|paling banyak|(?:duit|uang)(?:ku|nya)? (?:ke ?mana|larinya)|ke ?mana (?:aja )?(?:duit|uang)" },
  { tool: "get_todos", words: "todos?|to-dos?|tugas|to do" },
];

// words a budget or spending question is made of; anything longer than these may name what is asked about
const QUESTION_FILLER = new Set(
  "paling banyak kemana mana larinya sisa dana uang duit budget anggaran jatah pengeluaran pemakaian terpakai spending spent spend habis abis keluar udah sudah berapa bulan minggu tahun hari lalu kemarin kemaren saya kita dong donk nih masih untuk buat total semua overbudget melebihi kelebihan jebol yang apa aja saja cek lihat liat tampilkan show kategori category sekarang tersisa dari pakai pake much left this last month week year today yesterday what january february march april june july august september october november december januari februari maret mei juni juli agustus oktober desember".split(" "),
);

/** A money question that names something no category or group answers to ("sisa budget fashion"): the model is asked first. */
export function unnamedTopic(message: string, route: Route): boolean {
  if (route.kind !== "tool" || (route.tool !== "get_budget_left" && route.tool !== "get_spending")) return false;
  if (route.input.category || ("accounts" in route.input && route.input.accounts)) return false;
  return message.toLowerCase().split(/[^\p{L}]+/u).some((w) => w.length >= 4 && !QUESTION_FILLER.has(w.replace(/(?:nya|ku)$/, "")) && !QUESTION_FILLER.has(w));
}

/** The group or the one category a question is about: "sisa budget transport", "sisa budget makan". */
function askedCategory(message: string, reading: Reading, context: ReaderContext): { category?: string } {
  const name = groupNamed(message, context)?.name ?? (reading.category.kind === "one" ? reading.category.value.name : undefined);
  return name ? { category: name } : {};
}

function questionRoute(tool: (typeof QUESTIONS)[number]["tool"], message: string, reading: Reading, context: ReaderContext): Route {
  const period = readPeriod(message, context.today) ?? {};
  switch (tool) {
    case "get_bills_due":
      return { kind: "tool", tool, input: {} };
    case "get_budget_left":
      return { kind: "tool", tool, input: { ...askedCategory(message, reading, context), ...period } };
    case "get_balances":
      // two accounts in the text ("cc") are both shown, never all of them and never a guess of one
      return { kind: "tool", tool, input: reading.account.kind === "one" ? { account: reading.account.value.name } : reading.account.kind === "many" ? { accounts: reading.account.values.map((a) => a.name) } : {} };
    case "get_spending": {
      const accounts = reading.account.kind === "one" ? [reading.account.value.name] : reading.account.kind === "many" ? reading.account.values.map((a) => a.name) : null;
      return { kind: "tool", tool, input: { ...askedCategory(message, reading, context), ...(accounts ? { accounts } : {}), ...period } };
    }
    case "get_todos":
      return { kind: "tool", tool, input: { scope: has(message, "semua|all|everyone|everybody") ? "all" : "mine" } };
  }
}

/**
 * Where a message goes before any model: a to-do to add, the questions one or more tools answer (no model
 * call, the answer is the tools' summaries, in the order the member asked them), or a transaction. A message
 * that names an amount is a transaction. Anything else comes back empty: it is for a model.
 */
export function routeAll(message: string, context: ReaderContext): Route[] {
  const todo = message.match(TODO_ADD);
  // "todo saya" and "tugas saya apa" ask for the list; a title does not start with such a word
  if (todo && !/^(?:saya|aku|kita|semua|all|my|me|mine|list|daftar|hari ini|today)(?:\s|$)/iu.test(todo[1]!) && !has(message, "apa|what|which")) return [{ kind: "tool", tool: "add_todo", input: { title: todo[1]!.trim() } }];
  const talk = TALK.find((t) => t.re.test(message));
  if (talk) return [{ kind: "smalltalk", topic: talk.topic }];
  const reading = readMessage(message, context);
  if (isCorrection(message)) return [];
  // "kopi 50 cash" is an entry whose amount has to be asked
  const entry = reading.small !== undefined && (reading.account.kind !== "none" || reading.category.kind !== "none");
  if (reading.amount.kind !== "none" || entry) return [{ kind: "transaction", reading: ownAccount(reading, context.person) }];
  const asked = QUESTIONS.flatMap((q) => {
    // "saldoku", "pengeluarannya": the possessive ending is part of the word
    const at = new RegExp(`${WORD}(?:${q.words})(?:ku|nya|mu)?${END}`, "iu").exec(message)?.index;
    return at === undefined ? [] : [{ at, route: questionRoute(q.tool, message, reading, context) }];
  })
    .sort((a, b) => a.at - b.at)
    .map((q) => q.route);
  if (asked.length > 0) return asked;
  // "dana darurat berapa": an account asked for by what its remarks say it is for. Questions only: in an entry
  // those words ("renov rumah") are what was bought
  if (reading.account.kind === "none" && has(message, "berapa|brp|how much")) {
    const meant = context.accounts.filter((a) => a.active && words(a.remarks ?? "").length > 1 && phraseIn(message, a.remarks!.trim()));
    if (meant.length === 1) return [{ kind: "tool", tool: "get_balances", input: { account: meant[0]!.name } }];
  }
  const listed = listRoute(message, reading, context);
  if (listed) return [listed];
  // "jajan bulan ini berapa": a category and a sum is what was spent on it
  if (reading.category.kind === "one" && has(message, "berapa|brp|total|how much")) return [questionRoute(has(message, LEFT) ? "get_budget_left" : "get_spending", message, reading, context)];
  // "cash istri sama cash suami digabung jadi berapa": accounts and a sum, without the word "saldo"
  if (reading.account.kind !== "none" && has(message, "berapa|brp|gabung|digabung|total|jumlah|how much")) return [questionRoute("get_balances", message, reading, context)];
  const fixed = message.trim().split(/\s+/).length <= 3 ? fixTypos(message) : message;
  return fixed === message ? [] : routeAll(fixed, context);
}

/** The same word in two spellings: "transportasi", "transport", "transportation". */
function alike(a: string, b: string): boolean {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i >= Math.min(a.length, b.length, 6) && Math.min(a.length, b.length) >= 5;
}

const spoken = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);

/** A group the line names, with the categories in it: what to show when the member forgot them. */
export function groupNamed(message: string, context: ReaderContext): { name: string; children: Named[] } | null {
  const said = spoken(message);
  const group = context.categories.find((c) => c.active && c.group && spoken(c.name).some((n) => said.some((w) => alike(w, n))));
  if (!group) return null;
  const children = context.categories.filter((c) => c.active && !c.group && c.fullName.startsWith(`${group.fullName} › `));
  return children.length > 0 ? { name: group.fullName, children: children.map((c) => ({ appId: c.appId, name: c.fullName })) } : null;
}

// said around the name when answering ("masuk ke groceries aja")
const AROUND = new Set(["kategori", "category", "masuk", "masukin", "masukkan", "aja", "saja", "deh", "dong", "yang", "itu", "pilih"]);

/** A part of a listed name ("ride hailing") when it fits one of them only. */
export function optionNamed(message: string, options: Named[]): Named | null {
  const said = spoken(message).filter((w) => !AROUND.has(w.replace(/nya$/, "")));
  if (said.length === 0) return null;
  const fitting = (fits: (name: string, word: string) => boolean, part: (o: Named) => string) => options.filter((o) => said.every((w) => spoken(part(o)).some((n) => fits(n, w))));
  const same = (n: string, w: string) => n === w;
  const starts = (n: string, w: string) => w.length >= 4 && n.startsWith(w);
  // the whole word first, then its start ("grocer"); of several, the one whose own name (not its group's) has it
  for (const fits of [same, starts]) {
    const found = fitting(fits, (o) => o.name);
    const narrowed = found.length > 1 ? fitting(fits, (o) => o.name.split(" › ").at(-1)!) : found;
    if (found.length > 0) return narrowed.length === 1 ? narrowed[0]! : null;
  }
  return null;
}

/** "lihat transportasi ada apa aja": the latest entries of a category (a group too) or an account. */
function listRoute(message: string, reading: Reading, context: ReaderContext): Route | null {
  if (!has(message, "lihat|daftar|list|rincian|detail|show|ada apa|transaksi|transactions|history|riwayat|mutasi|input apa|catat apa|barusan (?:di)?(?:catat|input)")) return null;
  const said = message.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 5);
  // "transportasi" finds "Transport": one of the two starts with the other
  // the group itself before a child that happens to start with the same word
  const fits = context.categories.filter((c) => c.active && said.some((w) => alike(w, c.name.toLowerCase())));
  const group = fits.find((c) => c.group) ?? fits[0];
  const category = reading.category.kind === "one" ? reading.category.value.name : group?.fullName;
  const account = reading.account.kind === "one" ? reading.account.value.name : undefined;
  if (!category && !account && !has(message, "transaksi|transactions|input apa|catat apa|barusan (?:di)?(?:catat|input)")) return null;
  return { kind: "tool", tool: "recent_transactions", input: { ...(category ? { category } : {}), ...(account ? { account } : {}), ...(readPeriod(message, context.today) ?? {}) } };
}

// "jatah jajan tinggal berapa" asks what is left, not what was spent
const LEFT = "sisa|tinggal|jatah|masih (?:bisa|boleh)";

// words that ask for more than a figure: the tools can show numbers, not reasons or comparisons
const MORE = "kenapa|mengapa|why|saran|advice|suggest|bandingkan|dibandingkan|dibanding|compare|versus|vs|gimana|bagaimana|how can|how do|should";

/** True when a keyword matched but the message asks for more than that tool shows: a model should answer. */
export const wantsMore = (message: string) => has(message, MORE);

/**
 * "yang BCA?" after "saldo": a short line that only names an account or a category asks the same thing about it.
 * Null when the line is not that, or what came before was not a question about money.
 */
export function followUp(message: string, previous: string[], context: ReaderContext): Route | null {
  if (message.trim().split(/\s+/).length > 5) return null;
  // the latest question about money, however many lines back it was (entries and thanks sit in between)
  const last = [...previous].reverse().map((line) => routeAll(line, context)[0]).find((r) => r?.kind === "tool");
  if (last?.kind !== "tool" || (last.tool !== "get_balances" && last.tool !== "get_spending" && last.tool !== "get_budget_left" && last.tool !== "recent_transactions")) return null;
  const reading = readMessage(message, context);
  if (reading.amount.kind !== "none") return null;
  // "kalo bulan lalu?": the same question about another span
  const period = readPeriod(message, context.today);
  if (last.tool === "get_budget_left") {
    const asked = askedCategory(message, reading, context);
    return period || asked.category ? { ...last, input: { ...last.input, ...period, ...asked } } : null;
  }
  if (last.tool === "recent_transactions") return period ? { ...last, input: { ...last.input, ...period } } : null;
  const named = last.tool === "get_balances" ? reading.account : reading.category;
  const group = last.tool === "get_spending" && groupNamed(message, context) !== null;
  if (named.kind === "none" && !group) return period && last.tool === "get_spending" ? { ...last, input: { ...last.input, ...period } } : null;
  const next = questionRoute(last.tool, message, reading, context);
  // a new category or account keeps the span that was being looked at
  return next.kind === "tool" && next.tool === "get_spending" && last.tool === "get_spending" ? { ...next, input: { ...last.input, ...next.input } } : next;
}

/** The first thing the message asks for, or null: `routeAll` for a caller that answers one thing. */
export function routeMessage(message: string, context: ReaderContext): Route | null {
  const routes = routeAll(message, context);
  // a message that matched several questions starts with the one it named first only when asked for one
  return routes[0] ?? null;
}
