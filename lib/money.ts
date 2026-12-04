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

/** Rounds to the smallest unit of the currency: whole rupiah, cents for USD. */
export function roundMoney(amount: number, currency: Currency): number {
  const factor = currency === "IDR" ? 1 : 100;
  return Math.round(amount * factor) / factor;
}

/** `Rp 1.250.000` or `$1,200.50`, grouped by the user's number format. */
export function formatMoney(amount: number, currency: Currency, format: NumberFormat = "id"): string {
  const locale = format === "id" ? "id-ID" : "en-US";
  const digits = currency === "IDR" ? 0 : 2;
  const text = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? "-" : "";
  return currency === "IDR" ? `${sign}Rp ${text}` : `${sign}$${text}`;
}

/** Turns typed digits into a plain number string: drops grouping, makes the decimal mark a dot. */
function normalizeNumber(token: string, format: NumberFormat): string {
  return format === "id" ? token.replaceAll(".", "").replace(",", ".") : token.replaceAll(",", "");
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
