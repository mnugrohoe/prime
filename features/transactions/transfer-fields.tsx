"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy } from "@/components/form-field";
import type { Currency } from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import type { Category } from "@/features/categories/client";
import type { Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";

// The transfer part of the transaction form (owner 2026-12-05): money leaves one or more accounts
// (From) and arrives in one or more (To), with optional fees paid for it. One source to one destination
// in one currency looks as it always did: one amount. When one side has a single line and the other
// several, the single line's amount is the other side's total and is shown, not typed. Two currencies
// go one to one with both real amounts and the implied rate.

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

/**
 * Which side's single amount is worked out from the other side: "to" when one source goes to one
 * destination in one currency, or many sources to one destination; "from" for one source to many;
 * null when both sides have several lines, or one to one across two currencies (both are typed).
 */
export function transferPlan(from: MoneyLine[], to: MoneyLine[], currencyOf: CurrencyOf) {
  const known = [...from, ...to].filter((line) => line.accountAppId).map((line) => currencyOf(line.accountAppId));
  const oneCurrency = new Set(known).size <= 1;
  const computed: "from" | "to" | null =
    from.length === 1 && to.length === 1 ? (oneCurrency ? "to" : null) : from.length === 1 ? "from" : to.length === 1 ? "to" : null;
  return { computed, oneCurrency };
}

const total = (lines: MoneyLine[]) => lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);

/** The lines with the worked-out side filled in, as they are sent. */
export function effectiveTransfer(from: MoneyLine[], to: MoneyLine[], currencyOf: CurrencyOf) {
  const { computed } = transferPlan(from, to, currencyOf);
  if (computed === "from") return { from: [{ ...from[0]!, amount: total(to) }], to };
  if (computed === "to") return { from, to: [{ ...to[0]!, amount: total(from) }] };
  return { from, to };
}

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
  accountChoices,
  feeCategories,
  currencyOf,
  errorFor,
  lookups,
  text,
}: {
  from: MoneyLine[];
  to: MoneyLine[];
  fees: FeeLine[];
  setFrom: (lines: MoneyLine[]) => void;
  setTo: (lines: MoneyLine[]) => void;
  setFees: (lines: FeeLine[]) => void;
  accountChoices: { value: string; label: string; detail?: string }[];
  /** Expense categories a fee may take. */
  feeCategories: Category[];
  currencyOf: CurrencyOf;
  errorFor: (field: string) => string | undefined;
  lookups: Lookups;
  text: TransactionsText;
}) {
  const { t, common } = text;
  const { computed, oneCurrency } = transferPlan(from, to, currencyOf);
  const rows = from.length + to.length + fees.length;
  const balanceError = errorFor("to");
  const sameError = errorFor("toAccountAppId");
  const usedFrom = new Set(from.map((line) => line.accountAppId));

  function side(
    which: "from" | "to",
    lines: MoneyLine[],
    set: (lines: MoneyLine[]) => void,
    label: string,
    addLabel: string,
  ) {
    const showsAmount = computed !== which;
    const update = (key: number, patch: Partial<MoneyLine>) =>
      set(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{label}</legend>
        {lines.map((line, index) => {
          // the first line keeps the ids the single-line form always had
          const accountId = index === 0 ? (which === "from" ? "tx-from" : "tx-to") : `tx-${which}-${line.key}`;
          const amountId = index === 0 ? (which === "from" ? "tx-amount" : "tx-amount-in") : `tx-${which}-${line.key}-amount`;
          const lineCurrency = currencyOf(line.accountAppId) ?? "IDR";
          return (
            <div key={line.key} className="flex items-start gap-2">
              <ChoiceSelect<string | null>
                id={accountId}
                aria-label={`${label} ${index + 1}`}
                className="min-w-0 flex-1"
                value={line.accountAppId}
                onValueChange={(v) => update(line.key, { accountAppId: v })}
                placeholder={t.account}
                choices={which === "to" ? accountChoices.filter((a) => !usedFrom.has(a.value)) : accountChoices}
                {...(which === "to" && index === 0 ? describedBy(accountId, sameError) : {})}
              />
              {showsAmount ? (
                <AmountInput
                  id={amountId}
                  aria-label={`${t.amount} ${label} ${index + 1}`}
                  value={line.amount}
                  onValueChange={(v) => update(line.key, { amount: v })}
                  currency={lineCurrency}
                  format={lookups.format}
                  invalidText={common.calculatorInvalid}
                  resultText={common.calculatorResult}
                  calculator={common.calculator}
                  className="w-36"
                />
              ) : (
                // worked out from the other side: shown, not typed
                <output
                  aria-label={`${t.amount} ${label}`}
                  className="flex h-9 w-36 items-center justify-end px-3 text-sm text-muted-foreground tabular-nums"
                >
                  {formatMoney(total(which === "from" ? to : from), lineCurrency, lookups.format)}
                </output>
              )}
              {lines.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="mt-0.5"
                  aria-label={`${t.removeLine} ${label} ${index + 1}`}
                  onClick={() => set(lines.filter((l) => l.key !== line.key))}
                >
                  <XIcon />
                </Button>
              )}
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
          <PlusIcon /> {addLabel}
        </Button>
      </fieldset>
    );
  }

  const updateFee = (key: number, patch: Partial<FeeLine>) =>
    setFees(fees.map((fee) => (fee.key === key ? { ...fee, ...patch } : fee)));

  return (
    <div className="flex flex-col gap-4">
      {side("from", from, setFrom, t.from, t.addSource)}
      {side("to", to, setTo, t.to, t.addDestination)}
      {sameError && (
        <p id="tx-to-error" role="alert" className="text-xs text-destructive">
          {sameError}
        </p>
      )}

      {computed === null && from.length > 1 && to.length > 1 && (
        <p className="text-xs text-muted-foreground tabular-nums">
          {t.transferTotals
            .replace("{out}", formatMoney(total(from), currencyOf(from[0]!.accountAppId) ?? "IDR", lookups.format))
            .replace("{in}", formatMoney(total(to), currencyOf(to[0]!.accountAppId) ?? "IDR", lookups.format))}
        </p>
      )}
      {!oneCurrency && from.length === 1 && to.length === 1 && (
        <RateHint
          from={currencyOf(from[0]!.accountAppId) ?? "IDR"}
          to={currencyOf(to[0]!.accountAppId) ?? "IDR"}
          out={from[0]!.amount}
          into={to[0]!.amount}
          lookups={lookups}
          t={t}
        />
      )}
      {balanceError && (
        <p role="alert" className="text-xs text-destructive">
          {balanceError}
        </p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t.fees}</legend>
        <p className="mb-1 text-xs text-muted-foreground">{t.feesHint}</p>
        {fees.map((fee, index) => (
          <div key={fee.key} className="flex flex-col gap-2 rounded-xl border p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">{t.fee.replace("{n}", String(index + 1))}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${t.removeLine} ${t.fee.replace("{n}", String(index + 1))}`}
                onClick={() => setFees(fees.filter((f) => f.key !== fee.key))}
              >
                <XIcon />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <ChoiceSelect<string | null>
                id={`tx-fee-${fee.key}-category`}
                aria-label={t.category}
                value={fee.categoryAppId}
                onValueChange={(v) => updateFee(fee.key, { categoryAppId: v })}
                placeholder={t.category}
                choices={feeCategories.map((c) => ({ value: c.appId, label: c.name }))}
              />
              <ChoiceSelect<string | null>
                id={`tx-fee-${fee.key}-account`}
                aria-label={t.account}
                value={fee.accountAppId}
                onValueChange={(v) => updateFee(fee.key, { accountAppId: v })}
                placeholder={t.account}
                choices={accountChoices}
              />
              <Input
                aria-label={t.description}
                placeholder={t.description}
                value={fee.description}
                onChange={(e) => updateFee(fee.key, { description: e.target.value })}
                maxLength={200}
              />
              <AmountInput
                id={`tx-fee-${fee.key}-amount`}
                aria-label={t.amount}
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
          </div>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          disabled={rows >= 20 || fees.length >= 5}
          onClick={() =>
            setFees([
              ...fees,
              // paid from the first source by default
              { key: lineKey(), accountAppId: from[0]?.accountAppId ?? null, categoryAppId: null, amount: null, description: "" },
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
