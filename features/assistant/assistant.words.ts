// Two small things a person types that the reader cannot: an amount in words ("dua puluh ribu") and a
// question word with a letter missing or wrong ("aldo cash"). Pure.

const DIGITS: Record<string, number> = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11 };
const HUNDRED = { seratus: 100, ratus: 100 } as const;
const WORDS = "satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|belas|puluh|seratus|ratus|seribu|ribu|sejuta|juta";
const RUN = new RegExp(`(?<![\\p{L}\\p{N}])(?:${WORDS})(?:\\s+(?:${WORDS}))*(?![\\p{L}\\p{N}])`, "giu");

function value(words: string[]): number | null {
  let total = 0;
  let part = 0;
  let digit = 0;
  let thousands = false;
  for (const word of words) {
    if (word in DIGITS) digit = DIGITS[word]!;
    else if (word === "belas") [part, digit] = [part + digit + 10, 0];
    else if (word === "puluh") [part, digit] = [part + (digit || 1) * 10, 0];
    else if (word in HUNDRED) [part, digit] = [part + (word === "seratus" ? 1 : digit || 1) * 100, 0];
    else {
      const unit = word.endsWith("juta") ? 1e6 : 1e3;
      const count = word.startsWith("se") ? 1 : part + digit;
      if (count === 0) return null;
      total += count * unit;
      [part, digit, thousands] = [0, 0, true];
    }
  }
  // only an amount of thousands or millions: "dua orang" and "lima" stay words
  return thousands ? total + part + digit : null;
}

/** "bensin dua puluh ribu" → "bensin 20rb", padded to the same length so positions in the text still hold. */
export function spellNumbers(text: string): string {
  return text.replace(RUN, (run) => {
    const amount = value(run.toLowerCase().split(/\s+/));
    if (amount === null) return run;
    const short = amount % 1e6 === 0 ? `${amount / 1e6}jt` : amount % 1e3 === 0 ? `${amount / 1e3}rb` : String(amount);
    return short.length <= run.length ? short.padEnd(run.length) : run;
  });
}

const QUESTION_WORDS = ["saldo", "tagihan", "anggaran", "pengeluaran"];

/** One letter missing, added or changed. */
function near(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (skipA: number, skipB: number) => a.slice(i + skipA) === b.slice(i + skipB);
  // two letters swapped ("slado") count as one mistake
  const swapped = a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && rest(2, 2);
  return swapped || rest(1, 1) || rest(1, 0) || rest(0, 1);
}

/** The message with a mistyped question word put right. For questions only: a save is never guessed at. */
export const fixTypos = (message: string) =>
  message.replace(/\p{L}{4,}/gu, (word) => QUESTION_WORDS.find((q) => near(word.toLowerCase(), q)) ?? word);

const TRADE = /(?<![\p{L}\p{N}-])(?:beli|membeli|jual|menjual|bayar|membayar|buy|bought|sell|sold|pay|paid)(?![\p{L}\p{N}-])/giu;

/** "beli kopi" is stored as "kopi": the category and the sign already say it was bought. A line of only such words stays. */
export function stripTradeWords(description: string): string {
  const rest = description.replace(TRADE, " ").replace(/\s+/g, " ").trim();
  return rest || description;
}

const SLANG: Record<string, string> = { seceng: "1rb", goceng: "5rb", ceban: "10rb", goban: "50rb", tunai: "cash", "kartu kredit": "cc" };
const SLANG_WORDS = new RegExp(`(?<![\\p{L}\\p{N}])(?:${Object.keys(SLANG).join("|")})(?![\\p{L}\\p{N}])`, "giu");

/** Words for money and accounts as people say them, put the reader's way and padded to the same length. */
export const casual = (text: string) => spellNumbers(text).replace(SLANG_WORDS, (word) => SLANG[word.toLowerCase()]!.padEnd(word.length));

/** "salah, harusnya 30rb" or "ga jadi" is about an earlier entry: it never starts a new one. */
/** Calling something off: it never changes an entry and never records one. */
export const isCancel = (message: string) => /^\s*(?:hapus|batal|batalin|cancel)(?![\p{L}])|(?<![\p{L}])(?:ga|gak|nggak|enggak|tidak) jadi(?![\p{L}])/iu.test(message);

const CORRECTION = [
  /^\s*(?:salah|harusnya|hapus|batal|batalin|cancel|koreksi|revisi|(?:ganti|ubah)\s+(?:akun|rekening|kategori|jumlah|nominal|tanggal|jadi|ke)(?:nya)?)(?![\p{L}])|(?<![\p{L}])(?:ga|gak|nggak|enggak|tidak) jadi(?![\p{L}])/iu,
  // "eh salah kategori", "bukan, kategorinya groceries", "bukan itu"
  /^\s*(?:(?:eh|duh|maaf|sorry)[\s,]+)?(?:salah|seharusnya|bukan\s*,|bukan\s+itu)(?![\p{L}])/iu,
  // "bukan 2jt tapi 2,75jt", "bukan makan tapi groceries" (owner's chat 2026-12-17)
  /^\s*bukan\s+\S.*?\s(?:tapi|tp|tpi|melainkan)\s+\S/iu,
  // "kategorinya ride", "kategori nya trip", "akunnya bca": naming the part and its new value
  /^\s*(?:kategori|category|akun|rekening)\s*nya\s+(?!apa|berapa|brp|ada)\S/iu,
  // "kategorinya harusnya internet", "nominalnya 50rb bukan 40rb"
  /^\s*(?:kategori|category|akun|rekening|nominal|jumlah|harga|tanggal|tgl)(?:nya)?\s+(?:harusnya|seharusnya|bukan|jadi|ganti|salah)(?![\p{L}])/iu,
  /^\s*(?:nominal|jumlah|harga)nya\s+(?:rp\.?\s*)?\d/iu,
  // with a number in it, a line starting like these is an entry of its own ("itu gaji masuk 5jt")
  /^\s*(?:itu|(?:yang|yg)\s+tadi)(?![\p{L}])(?=\D*$).*(?<![\p{L}])(?:masuk|masukin|harusnya|seharusnya|bukan)(?![\p{L}])/iu,
  /^\s*(?:(?:masukin|masukkan)\s+(?:aja\s+)?ke|(?:pindahin|pindahkan)\s+(?:ke\s+)?kategori)(?![\p{L}])(?=\D*$)/iu,
];
export const isCorrection = (message: string) => CORRECTION.some((re) => re.test(message));

/** Asking for a saved entry to be deleted ("hapus kopi", "delete the last one"): the bot asks to confirm, never deletes on this alone. */
export const isDelete = (message: string) => /^\s*(?:hapus|hapusin|delete|remove|buang)(?![\p{L}])/iu.test(message);

/** A typed yes to "delete it?", the same as tapping the button (Telegram has no button for it). */
export const isYes = (message: string) => /^\s*(?:ya|iya|yes|yep|ok|oke|okay|hapus|delete|confirm|konfirmasi|lanjut|boleh|예|はい|是|对|對|好)\s*[.!]*\s*$/iu.test(message);

/** A typed no to "delete it?". */
export const isNo = (message: string) => /^\s*(?:tidak|nggak|gak|ga|no|nope|jangan|batal|cancel|keep|simpan|아니요|いいえ|否|不)\s*[.!]*\s*$/iu.test(message);
