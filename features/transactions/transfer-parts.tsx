"use client";

import type { Currency } from "@/lib/domain";


/**
 * An account and amount on one side of the transfer. `appId`: the row it already is, when editing;
 * `description`: that row's own text when it differs from the transfer's, kept as it is on save.
 */
export interface MoneyLine {
  key: number;
  appId?: string;
  accountAppId: string | null;
  amount: number | null;
  description?: string;
}

/** A fee paid for the transfer: an expense row in the same group. */
export interface FeeLine extends MoneyLine {
  categoryAppId: string | null;
  description: string;
}

export type CurrencyOf = (accountAppId: string | null) => Currency | undefined;

/** Why a line or the transfer cannot be saved; each has a message in `transactions.errors`. */
export type TransferReason = "pickAccount" | "pickCategory" | "amount" | "inFrom" | "twice" | "currencies" | "unbalanced";

const cents = (n: number) => Math.round(n * 100);

export const total = (lines: MoneyLine[]) => lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);

/** One source to one destination in one currency: one amount, the To line takes the same. */
export function isMirrored(from: MoneyLine[], to: MoneyLine[], currencyOf: CurrencyOf): boolean {
  if (from.length !== 1 || to.length !== 1) return false;
  const a = currencyOf(from[0]!.accountAppId);
  const b = currencyOf(to[0]!.accountAppId);
  return !a || !b || a === b;
}

/** The lines as they are sent: a mirrored To line takes the From amount. */
export function effectiveTransfer(from: MoneyLine[], to: MoneyLine[], currencyOf: CurrencyOf) {
  return isMirrored(from, to, currencyOf) ? { from, to: [{ ...to[0]!, amount: from[0]!.amount }] } : { from, to };
}

/**
 * Everything the transfer section shows and checks, worked out on the device: the totals, whether
 * they match, and a reason per field key (`from.<key>.account`, `to.<key>.amount`,
 * `fee.<key>.category`, `transfer`). `live` reasons show at once (a conflict); the others (an empty
 * field) once Save was pressed. Any reason stops the save.
 */
export function transferCheck(from: MoneyLine[], to: MoneyLine[], fees: FeeLine[], currencyOf: CurrencyOf) {
  const mirrored = isMirrored(from, to, currencyOf);
  const sent = effectiveTransfer(from, to, currencyOf);
  const issues: Record<string, TransferReason> = {};
  const live = new Set<string>();
  const flag = (key: string, reason: TransferReason, now = false) => {
    if (issues[key]) return;
    issues[key] = reason;
    if (now) live.add(key);
  };

  const fromAccounts = new Set(from.map((line) => line.accountAppId).filter(Boolean));
  for (const [which, lines] of [["from", sent.from], ["to", sent.to]] as const) {
    const seen = new Set<string>();
    for (const line of lines) {
      const base = `${which}.${line.key}`;
      if (!line.accountAppId) flag(`${base}.account`, "pickAccount");
      else if (which === "to" && fromAccounts.has(line.accountAppId)) flag(`${base}.account`, "inFrom", true);
      else if (seen.has(line.accountAppId)) flag(`${base}.account`, "twice", true);
      if (line.accountAppId) seen.add(line.accountAppId);
      if (!line.amount || line.amount <= 0) flag(`${base}.amount`, "amount");
    }
  }
  for (const fee of fees) {
    if (!fee.categoryAppId) flag(`fee.${fee.key}.category`, "pickCategory");
    if (!fee.accountAppId) flag(`fee.${fee.key}.account`, "pickAccount");
    if (!fee.amount || fee.amount <= 0) flag(`fee.${fee.key}.amount`, "amount");
  }

  const sides = [...sent.from, ...sent.to].filter((line) => line.accountAppId);
  const currencies = new Set(sides.map((line) => currencyOf(line.accountAppId)));
  const oneCurrency = currencies.size <= 1;
  const outTotal = total(sent.from);
  const inTotal = total(sent.to);
  const complete = [...sent.from, ...sent.to].every((line) => line.amount && line.amount > 0);
  let balance: "match" | "more" | "less" | "incomplete" | "rate";
  if (!oneCurrency) balance = "rate";
  else if (!complete) balance = "incomplete";
  else balance = cents(inTotal) === cents(outTotal) ? "match" : cents(inTotal) > cents(outTotal) ? "more" : "less";
  if (!oneCurrency && (from.length > 1 || to.length > 1)) flag("transfer", "currencies", true);
  else if (balance === "more" || balance === "less") flag("transfer", "unbalanced", true);

  return {
    mirrored,
    oneCurrency,
    currency: (sides[0] && currencyOf(sides[0].accountAppId)) || "IDR",
    outTotal,
    inTotal,
    feeTotal: total(fees),
    balance,
    issues,
    live,
  };
}

export type TransferCheck = ReturnType<typeof transferCheck>;
