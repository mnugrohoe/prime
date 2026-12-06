"use client";

import { CircleAlertIcon, CircleCheckIcon, PlusIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import type { Currency } from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import type { Category } from "@/features/categories/client";
import type { Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";

// The transfer part of the transaction form (owner 2026-12-05): money leaves one or more accounts
// (From) and arrives in one or more (To), with optional fees paid for it. One source to one destination
// in one currency looks as it always did: one amount, and To says "Same amount". Every other line takes
// its own amount, and the totals under the lines say whether Out and In match or by how much they
// differ, while typing. Two currencies go one to one with both real amounts and the implied rate.
// Mistakes show in the form, not after a trip to the server (transferCheck): a conflict as soon as it
// happens, an empty field once Save was pressed. The server checks the same again.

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

type CurrencyOf = (accountAppId: string | null) => Currency | undefined;

/** Why a line or the transfer cannot be saved; each has a message in `transactions.errors`. */
export type TransferReason = "pickAccount" | "pickCategory" | "amount" | "inFrom" | "twice" | "currencies" | "unbalanced";

const cents = (n: number) => Math.round(n * 100);
const total = (lines: MoneyLine[]) => lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);

/**
 * The category a new fee starts with (owner 2026-12-06): the active expense named like "Service & Admin
 * Fee", else the first whose name has "fee" or "admin". Null when there is none; the owner picks one.
 */
export function defaultFeeCategory(categories: Pick<Category, "appId" | "name" | "active">[]): string | null {
  const active = categories.filter((c) => c.active);
  const service = active.find((c) => /service/i.test(c.name) && /fee/i.test(c.name));
  return (service ?? active.find((c) => /fee|admin/i.test(c.name)))?.appId ?? null;
}

/**
 * Fees pay from the sender by default (owner 2026-12-06): when the first From account changes, a fee that
 * still pays from the old one (or from none) moves with it; a fee set to another account keeps it.
 */
export function followSender(fees: FeeLine[], before: string | null, after: string | null): FeeLine[] {
  if (before === after) return fees;
  return fees.map((fee) => (fee.accountAppId === before || fee.accountAppId === null ? { ...fee, accountAppId: after } : fee));
}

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

let nextKey = 1000;
/** A fresh key for a line added on screen. */
export const lineKey = () => ++nextKey;

export function TransferFields({
  from,
  to,
  fees,
  setFrom,
  setTo,
  setFees,
  check,
  showAll,
  accountChoices,
  feeCategories,
  currencyOf,
  lookups,
  text,
}: {
  from: MoneyLine[];
  to: MoneyLine[];
  fees: FeeLine[];
  setFrom: (lines: MoneyLine[]) => void;
  setTo: (lines: MoneyLine[]) => void;
  setFees: (lines: FeeLine[]) => void;
  check: TransferCheck;
  /** Save was pressed: empty fields show their message too. */
  showAll: boolean;
  accountChoices: { value: string; label: string; detail?: string }[];
  /** Expense categories a fee may take. */
  feeCategories: Category[];
  currencyOf: CurrencyOf;
  lookups: Lookups;
  text: TransactionsText;
}) {
  const { t, common } = text;
  const rows = from.length + to.length + fees.length;

  /** The message for a field key, if it should show now. */
  function problem(key: string): string | undefined {
    const reason = check.issues[key];
    if (!reason || !(showAll || check.live.has(key))) return undefined;
    return t.errors[reason];
  }

  /** A line's messages under it, read with its controls (aria-describedby). */
  function lineErrors(id: string, messages: (string | undefined)[]) {
    const shown = messages.filter(Boolean);
    if (shown.length === 0) return null;
    return (
      <p id={id} className="text-xs text-destructive">
        {shown.join(" ")}
      </p>
    );
  }

  function side(which: "from" | "to", lines: MoneyLine[], set: (lines: MoneyLine[]) => void) {
    const label = which === "from" ? t.from : t.to;
    const update = (key: number, patch: Partial<MoneyLine>) =>
      set(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    return (
      <fieldset className="flex flex-col gap-2" aria-describedby={`tx-${which}-hint`}>
        <legend className="text-sm font-medium">{label}</legend>
        <p id={`tx-${which}-hint`} className="text-xs text-muted-foreground">
          {which === "from" ? t.fromHint : t.toHint}
        </p>
        {lines.map((line, index) => {
          // the first line keeps the ids the single-line form always had
          const accountId = index === 0 ? (which === "from" ? "tx-from" : "tx-to") : `tx-${which}-${line.key}`;
          const amountId = index === 0 ? (which === "from" ? "tx-amount" : "tx-amount-in") : `tx-${which}-${line.key}-amount`;
          const errorId = `tx-${which}-${line.key}-error`;
          const accountProblem = problem(`${which}.${line.key}.account`);
          const amountProblem = which === "to" && check.mirrored ? undefined : problem(`${which}.${line.key}.amount`);
          const lineName = lines.length > 1 ? `${label} ${index + 1}` : label;
          return (
            <div key={line.key} className="flex flex-col gap-1">
              <div className="flex items-start gap-2">
                <ChoiceSelect<string | null>
                  id={accountId}
                  search={common.listSearch}
                  aria-label={`${lineName}: ${t.account}`}
                  aria-invalid={accountProblem ? true : undefined}
                  aria-describedby={accountProblem ? errorId : undefined}
                  className="min-w-0 flex-1"
                  value={line.accountAppId}
                  onValueChange={(v) => update(line.key, { accountAppId: v })}
                  placeholder={t.account}
                  choices={accountChoices}
                />
                {which === "to" && check.mirrored ? (
                  // one source, one destination, one currency: the amount above arrives whole
                  <span className="flex h-9 w-36 items-center px-3 text-sm text-muted-foreground">{t.sameAmount}</span>
                ) : (
                  <AmountInput
                    id={amountId}
                    aria-label={`${lineName}: ${t.amount}`}
                    aria-invalid={amountProblem ? true : undefined}
                    aria-describedby={amountProblem ? errorId : undefined}
                    placeholder={t.amount}
                    value={line.amount}
                    onValueChange={(v) => update(line.key, { amount: v })}
                    currency={currencyOf(line.accountAppId) ?? "IDR"}
                    format={lookups.format}
                    invalidText={common.calculatorInvalid}
                    resultText={common.calculatorResult}
                    calculator={common.calculator}
                    className="w-36"
                  />
                )}
                {lines.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="mt-0.5"
                    aria-label={`${t.removeLine}: ${lineName}`}
                    title={`${t.removeLine}: ${lineName}`}
                    onClick={() => set(lines.filter((l) => l.key !== line.key))}
                  >
                    <XIcon />
                  </Button>
                )}
              </div>
              {lineErrors(errorId, [accountProblem, amountProblem])}
            </div>
          );
        })}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={rows >= 20 || lines.length >= 10}
          onClick={() => set([...lines, { key: lineKey(), accountAppId: null, amount: null }])}
        >
          <PlusIcon /> {which === "from" ? t.addSource : t.addDestination}
        </Button>
      </fieldset>
    );
  }

  const updateFee = (key: number, patch: Partial<FeeLine>) =>
    setFees(fees.map((fee) => (fee.key === key ? { ...fee, ...patch } : fee)));

  return (
    <div className="flex flex-col gap-4">
      {side("from", from, (lines) => {
        setFrom(lines);
        const moved = followSender(fees, from[0]?.accountAppId ?? null, lines[0]?.accountAppId ?? null);
        if (moved !== fees) setFees(moved);
      })}
      {side("to", to, setTo)}


      <fieldset className="flex flex-col gap-2" aria-describedby="tx-fees-hint">
        <legend className="text-sm font-medium">{t.fees}</legend>
        <p id="tx-fees-hint" className="text-xs text-muted-foreground">
          {t.feesHint}
        </p>
        {fees.map((fee, index) => {
          const name = t.fee.replace("{n}", String(index + 1));
          const errorId = `tx-fee-${fee.key}-error`;
          const categoryProblem = problem(`fee.${fee.key}.category`);
          const accountProblem = problem(`fee.${fee.key}.account`);
          const amountProblem = problem(`fee.${fee.key}.amount`);
          const invalid = (p: string | undefined) => ({
            "aria-invalid": p ? true : undefined,
            "aria-describedby": p ? errorId : undefined,
          });
          return (
            <div key={fee.key} className="flex flex-col gap-2 rounded-xl border p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${t.removeLine}: ${name}`}
                  title={`${t.removeLine}: ${name}`}
                  onClick={() => setFees(fees.filter((f) => f.key !== fee.key))}
                >
                  <XIcon />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ChoiceSelect<string | null>
                  id={`tx-fee-${fee.key}-category`}
                  search={common.listSearch}
                  aria-label={`${name}: ${t.category}`}
                  {...invalid(categoryProblem)}
                  value={fee.categoryAppId}
                  onValueChange={(v) => updateFee(fee.key, { categoryAppId: v })}
                  placeholder={t.category}
                  choices={feeCategories.map((c) => ({ value: c.appId, label: c.name }))}
                />
                <ChoiceSelect<string | null>
                  id={`tx-fee-${fee.key}-account`}
                  search={common.listSearch}
                  aria-label={`${name}: ${t.feeAccount}`}
                  {...invalid(accountProblem)}
                  value={fee.accountAppId}
                  onValueChange={(v) => updateFee(fee.key, { accountAppId: v })}
                  placeholder={t.feeAccount}
                  choices={accountChoices}
                />
                <Input
                  aria-label={`${name}: ${t.description}`}
                  placeholder={t.description}
                  value={fee.description}
                  onChange={(e) => updateFee(fee.key, { description: e.target.value })}
                  maxLength={200}
                />
                <AmountInput
                  id={`tx-fee-${fee.key}-amount`}
                  aria-label={`${name}: ${t.amount}`}
                  {...invalid(amountProblem)}
                  placeholder={t.amount}
                  value={fee.amount}
                  onValueChange={(v) => updateFee(fee.key, { amount: v })}
                  currency={currencyOf(fee.accountAppId) ?? "IDR"}
                  format={lookups.format}
                  invalidText={common.calculatorInvalid}
                  resultText={common.calculatorResult}
                  calculator={common.calculator}
                />
              </div>
              {lineErrors(errorId, [categoryProblem, accountProblem, amountProblem])}
            </div>
          );
        })}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={rows >= 20 || fees.length >= 5}
          onClick={() =>
            setFees([
              ...fees,
              // paid from the first source, as a service fee, by default
              {
                key: lineKey(),
                accountAppId: from[0]?.accountAppId ?? null,
                categoryAppId: defaultFeeCategory(feeCategories),
                amount: null,
                description: "",
              },
            ])
          }
        >
          <PlusIcon /> {t.addFee}
        </Button>
      </fieldset>
    </div>
  );
}

/** "Implied rate 16.200 (current rate 16.180)" for a transfer between IDR and another currency. */
/**
 * The transfer's receipt, at the end of the form just before Save (owner 2026-12-06): total out, total
 * in, the fees and what leaves the accounts with them, then whether out and in balance, while typing.
 * Shown when there is something to add up: several lines, two currencies or a fee.
 */
export function TransferSummary({
  from,
  to,
  fees,
  check,
  showAll,
  currencyOf,
  serverError,
  lookups,
  text,
}: {
  from: MoneyLine[];
  to: MoneyLine[];
  fees: FeeLine[];
  check: TransferCheck;
  showAll: boolean;
  currencyOf: CurrencyOf;
  serverError: (field: string) => string | undefined;
  lookups: Lookups;
  text: TransactionsText;
}) {
  const { t } = text;
  const money = (amount: number) => formatMoney(amount, check.currency, lookups.format);
  const reason = check.issues.transfer;
  // the status line already says by how much out and in differ; only what it does not say shows below
  const currencies = reason === "currencies" && (showAll || check.live.has("transfer")) ? t.errors.currencies : undefined;
  const problems = [currencies ?? serverError("to"), serverError("toAccountAppId")].filter(Boolean);
  if (check.mirrored && fees.length === 0) return problems.length ? <p role="alert" className="text-xs text-destructive">{problems.join(" ")}</p> : null;

  // the row with the fees is the receipt's total: a rule above it and medium weight
  const row = (label: string, value: string, total = false) => (
    <div className={cn("col-span-2 grid grid-cols-subgrid", total && "mt-1 border-t pt-2 font-medium")}>
      <dt className={cn(!total && "text-muted-foreground")}>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
  return (
    <>
      <section
        aria-label={t.totalsLabel}
        // Save moves the focus here when the totals are what is wrong (no single field is)
        tabIndex={-1}
        data-problem={reason ? true : undefined}
        className={cn(
          "flex flex-col gap-2 rounded-lg border bg-muted/40 p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
          reason && "border-destructive",
        )}
      >
        <h3 className="text-xs font-medium text-muted-foreground">{t.totalsLabel}</h3>
        {check.oneCurrency && (
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 tabular-nums">
            {row(t.totalOut, money(check.outTotal))}
            {row(t.totalIn, money(check.inTotal))}
            {fees.length > 0 && row(t.totalFees, money(check.feeTotal))}
            {fees.length > 0 && row(t.totalWithFees, money(check.outTotal + check.feeTotal), true)}
          </dl>
        )}
        <p
          role="status"
          className={cn(
            "flex items-center gap-1.5 text-xs [&_svg]:size-4 [&_svg]:shrink-0",
            check.balance === "match" && "text-primary",
            (check.balance === "more" || check.balance === "less") && "text-destructive",
            (check.balance === "incomplete" || check.balance === "rate") && "text-muted-foreground",
          )}
        >
          {check.balance === "match" && (
            <>
              <CircleCheckIcon aria-hidden /> {t.totalsMatch}
            </>
          )}
          {check.balance === "more" && (
            <>
              <CircleAlertIcon aria-hidden /> {t.totalsMore.replace("{amount}", money(check.inTotal - check.outTotal))}
            </>
          )}
          {check.balance === "less" && (
            <>
              <CircleAlertIcon aria-hidden /> {t.totalsLess.replace("{amount}", money(check.outTotal - check.inTotal))}
            </>
          )}
          {check.balance === "incomplete" && t.totalsIncomplete}
          {check.balance === "rate" && t.totalsRate}
        </p>
        {check.balance === "rate" && from.length === 1 && to.length === 1 && (
          <RateHint
            from={currencyOf(from[0]!.accountAppId) ?? "IDR"}
            to={currencyOf(to[0]!.accountAppId) ?? "IDR"}
            out={from[0]!.amount}
            into={to[0]!.amount}
            lookups={lookups}
            t={t}
          />
        )}
      </section>
      {problems.length > 0 && (
        <p role="alert" className="text-xs text-destructive">
          {problems.join(" ")}
        </p>
      )}
    </>
  );
}

export function RateHint({
  from,
  to,
  out,
  into,
  lookups,
  t,
}: {
  from: Currency;
  to: Currency;
  out: number | null;
  into: number | null;
  lookups: Lookups;
  t: TransactionsText["t"];
}) {
  if (!out || !into || (from !== "IDR" && to !== "IDR")) return null;
  const foreign = from === "IDR" ? to : from;
  const implied = from === "IDR" ? out / into : into / out;
  const current = lookups.rates[foreign];
  return (
    <p className="text-xs text-muted-foreground tabular-nums">
      {t.impliedRate.replace("{rate}", formatMoney(implied, "IDR", lookups.format))}
      {current ? ` (${t.currentRate.replace("{rate}", formatMoney(current, "IDR", lookups.format))})` : ""}
    </p>
  );
}
