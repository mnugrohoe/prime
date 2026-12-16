"use client";

// The transfer part of the transaction form (owner 2026-12-05): money leaves one or more accounts
// (From) and arrives in one or more (To), with optional fees paid for it. One source to one destination
// in one currency looks as it always did: one amount, and To says "Same amount". Every other line takes
// its own amount, and the totals under the lines say whether Out and In match or by how much they
// differ, while typing. Two currencies go one to one with both real amounts and the implied rate.
// Mistakes show in the form, not after a trip to the server (transferCheck): a conflict as soon as it
// happens, an empty field once Save was pressed. The server checks the same again.

import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import type { Category } from "@/features/categories/client";
import type { Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";
import { type CurrencyOf, type FeeLine, type MoneyLine, type TransferCheck } from "./transfer-parts";
export { type MoneyLine } from "./transfer-parts";
export { type FeeLine } from "./transfer-parts";
export { type TransferReason } from "./transfer-parts";
export { isMirrored } from "./transfer-parts";
export { effectiveTransfer } from "./transfer-parts";
export { transferCheck } from "./transfer-parts";
export { type TransferCheck } from "./transfer-parts";
export { TransferSummary } from "./transfer-summary";
export { RateHint } from "./transfer-summary";

/**
 * The category a new fee starts with (owner 2026-12-06): the active expense named like "Bank & Admin
 * Fee", else the first whose name has "fee" or "admin". Null when there is none; the owner picks one.
 */
export function defaultFeeCategory(categories: Pick<Category, "appId" | "name" | "active">[]): string | null {
  const active = categories.filter((c) => c.active);
  const service = active.find((c) => /admin/i.test(c.name) && /fee/i.test(c.name));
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
