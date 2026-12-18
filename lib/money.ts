import { BASE_CURRENCY, signOf, type Currency, type TransactionType } from "./domain";

// Money rules (docs/04-DATABASE.md §5, R1.1). Pure, no server code.
// Amounts are stored positive; the sign comes from the type. IDR values use the current rate (Q30).

/** Number format of a user: `id` = 1.250.000,50, `en` = 1,250,000.50. */
export type NumberFormat = "id" | "en";

/** The amount with the sign of its type: positive adds to the balance, negative subtracts. */
export function signedAmount(type: TransactionType, amount: number): number {
  return signOf(type) * amount;
}

/** IDR value at the given rate (IDR per unit). IDR itself has rate 1. */
export function toIdr(amount: number, currency: Currency, rate: number): number {
  return currency === BASE_CURRENCY ? amount : amount * rate;
}

/**
 * Rounds to the smallest unit banks use: sen for IDR, cents for USD (owner, 2026-12-08: statements
 * such as Mandiri's show sen, so a balance and a reconcile keep them).
 */
export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** An amount in pieces, so a screen can draw the sen small and raised (components/money.tsx). */
export type MoneyParts = {
  sign: "" | "-";
  symbol: "Rp " | "$";
  whole: string;
  /** The decimal sign of the number format: `,` for id, `.` for en. */
  mark: string;
  /** Two digits, or null for IDR with no sen (`Rp 26.000`, not `Rp 26.000,00`). USD always has them. */
  fraction: string | null;
};

export function moneyParts(amount: number, currency: Currency, format: NumberFormat = "id"): MoneyParts {
  const cents = Math.round(Math.abs(amount) * 100);
  const whole = new Intl.NumberFormat(format === "id" ? "id-ID" : "en-US", { maximumFractionDigits: 0 }).format(Math.floor(cents / 100));
  const rest = cents % 100;
  return {
    sign: amount < 0 && cents > 0 ? "-" : "",
    symbol: currency === "IDR" ? "Rp " : "$",
    whole,
    mark: format === "id" ? "," : ".",
    fraction: currency === "IDR" && rest === 0 ? null : String(rest).padStart(2, "0"),
  };
}

/** `Rp 1.250.000`, `Rp 117.276,24` or `$1,200.50`, grouped by the user's number format. */
export function formatMoney(amount: number, currency: Currency, format: NumberFormat = "id"): string {
  const p = moneyParts(amount, currency, format);
  return `${p.sign}${p.symbol}${p.whole}${p.fraction === null ? "" : p.mark + p.fraction}`;
}

/** Turns typed digits into a plain number string: drops grouping, makes the decimal mark a dot. */
function normalizeNumber(token: string, format: NumberFormat): string {
  return format === "id" ? token.replaceAll(".", "").replace(",", ".") : token.replaceAll(",", "");
}

/**
 * Typed digits grouped as they are typed, like a desk calculator (owner 2026-12-09): each number of the
 * text gets its thousands marks again (`12500+7500` → `12.500+7.500` in the `id` format), and the decimal
 * part stays as typed, a trailing mark included. The other format's mark is a thousands mark here, so it
 * goes. Operators and brackets are kept. The value never changes: evaluateAmount reads both the same.
 */
export function groupTyped(text: string, format: NumberFormat = "id"): string {
  const [group, decimal] = format === "id" ? [".", ","] : [",", "."];
  return text.replace(/[0-9.,]+/g, (token) => {
    const at = token.indexOf(decimal);
    const whole = (at === -1 ? token : token.slice(0, at)).replaceAll(group, "");
    const fraction = at === -1 ? "" : decimal + token.slice(at + 1).replaceAll(group, "").replaceAll(decimal, "");
    const digits = whole.replace(/^0+(?=\d)/, "");
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, group) + fraction;
  });
}

/**
 * The amount calculator (10: 3.2 #2): `12.500+7.500` gives 20000. Supports + - * / and brackets.
 * Returns null for anything else, a division by zero or a result that is not finite.
 * A small parser, never `eval`.
 */
export function evaluateAmount(expression: string, format: NumberFormat = "id"): number | null {
  const tokens = expression.replace(/\s+/g, "").match(/[0-9.,]+|[-+*/()x×:]/g);
  if (!tokens || tokens.join("") !== expression.replace(/\s+/g, "")) return null;
  let i = 0;

  const peek = () => tokens[i];
  const next = () => tokens[i++];

  function factor(): number | null {
    const token = next();
    if (token === "-") {
      const value = factor();
      return value === null ? null : -value;
    }
    if (token === "(") {
      const value = sum();
      return next() === ")" ? value : null;
    }
    if (token === undefined || !/^[0-9.,]+$/.test(token)) return null;
    const value = Number(normalizeNumber(token, format));
    return Number.isFinite(value) ? value : null;
  }

  function product(): number | null {
    let value = factor();
    while (value !== null && ["*", "/", "x", "×", ":"].includes(peek() ?? "")) {
      const op = next();
      const right = factor();
      if (right === null) return null;
      if (op === "/" || op === ":") {
        if (right === 0) return null;
        value /= right;
      } else value *= right;
    }
    return value;
  }

  function sum(): number | null {
    let value = product();
    while (value !== null && (peek() === "+" || peek() === "-")) {
      const op = next();
      const right = product();
      if (right === null) return null;
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  const result = sum();
  return result !== null && i === tokens.length && Number.isFinite(result) ? result : null;
}

/** Short unit names for English and Indonesian (owner 2026-12-10: "K M B rb jt Mil"), smallest first. */
const shortUnits: Record<"en" | "id", [number, string][]> = {
  en: [[1e3, "K"], [1e6, "M"], [1e9, "B"], [1e12, "T"]],
  id: [[1e3, "rb"], [1e6, "jt"], [1e9, "Mil"], [1e12, "T"]],
};

/**
 * A number shortened for a small space (owner 2026-12-10), the one rule for amounts and chart labels
 * (Impeccable audit 2026-12-17 N7: a card wrote `3,9 M` and a chart `17.4m`): `3,8 jt`, `12 K`. Below a
 * thousand it is written in full. English and Indonesian use the owner's units with the user's decimal
 * sign; Korean, Japanese and Chinese count in their own units (만, 万, 億), as Intl writes them. One
 * decimal below 10 of a unit, none above, so a row keeps its width; never rounded up past the amount.
 * @param locale - the Intl locale of the app's language (`id-ID`, `en-GB`, `ko-KR`, ...)
 */
export function formatNumberShort(value: number, format: NumberFormat, locale: string): string {
  const size = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const grouped = format === "id" ? "id-ID" : "en-US";
  if (size < 1000) return sign + new Intl.NumberFormat(grouped, { maximumFractionDigits: 2 }).format(size);
  const units = locale.startsWith("id") ? shortUnits.id : locale.startsWith("en") ? shortUnits.en : null;
  if (!units) return sign + new Intl.NumberFormat(locale, { notation: "compact", maximumSignificantDigits: 3 }).format(size);
  const [unit, name] = units.findLast(([at]) => size >= at)!;
  const scaled = size / unit;
  const digits = scaled < 10 ? 1 : 0;
  const number = new Intl.NumberFormat(grouped, { maximumFractionDigits: digits }).format(Math.floor(scaled * 10 ** digits) / 10 ** digits);
  return `${sign}${number} ${name}`;
}

/** An amount shortened for a small space on a phone: `Rp 3,8 jt`, `Rp 12 K` (formatNumberShort with the currency). */
export function formatMoneyShort(amount: number, currency: Currency, format: NumberFormat, locale: string): string {
  if (Math.abs(amount) < 1000) return formatMoney(amount, currency, format);
  const p = moneyParts(amount, currency, format);
  return `${p.sign}${p.symbol}${formatNumberShort(Math.abs(amount), format, locale)}`;
}
