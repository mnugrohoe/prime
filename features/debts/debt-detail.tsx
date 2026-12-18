"use client";

import { SenText } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { type Lookups } from "@/features/transactions/client";
import { type Action, type DebtItem, type DebtsText } from "./debts-parts";
import { useDayText } from "@/components/day-text";

export function DebtDetail({
  debt,
  money,
  lookups,
  text,
  onRecord,
  onStart,
  onEdit,
}: {
  debt: DebtItem;
  money: (debt: DebtItem, amount: number) => string;
  lookups: Lookups;
  text: DebtsText;
  onRecord: (action: Action) => void;
  onStart: (entryAppId: string) => void;
  onEdit: () => void;
}) {
  const day = useDayText();
  const { t } = text;
  const accountName = (id: string | null) => lookups.accounts.find((a) => a.appId === id)?.name ?? t.noAccount;
  // a repayment moves money the other way from the debt: out for borrowed, in for lent
  const repayment = (income: boolean) => (debt.type === "BORROWED" ? !income : income);
  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader>
        <SheetTitle>{debt.name}</SheetTitle>
        <SheetDescription className="tabular-nums">
          {t.types[debt.type]} · {t.since.replace("{date}", day(debt.date))}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <div className="flex flex-col gap-0.5">
          <span className="font-heading text-2xl font-semibold tabular-nums">
            <SenText format={lookups.format}>{debt.settled ? t.settled : t.remainingOf.replace("{remaining}", money(debt, debt.remaining)).replace("{principal}", money(debt, debt.principal))}</SenText>
          </span>
          <span className="text-sm text-muted-foreground tabular-nums"><SenText format={lookups.format}>{t.repaidOf.replace("{repaid}", money(debt, debt.repaid))}</SenText></span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t.account}</dt>
          <dd>{accountName(debt.accountAppId)}</dd>
          {debt.description && (
            <>
              <dt className="text-muted-foreground">{t.descriptionLabel}</dt>
              <dd>{debt.description}</dd>
            </>
          )}
          {debt.remarks && (
            <>
              <dt className="text-muted-foreground">{t.remarks}</dt>
              <dd>{debt.remarks}</dd>
            </>
          )}
        </dl>
        {debt.bill && <p className="text-sm text-muted-foreground">{t.billHint.replace("{name}", debt.bill.name)}</p>}
        {/* an installment's money never passes through an account, so there is nothing to record */}
        {!debt.initialTransactionAppId && !debt.bill && (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed p-3">
            <p className="text-sm text-muted-foreground">{t.startHint}</p>
            <Button variant="outline" className="self-start" onClick={() => onRecord("start")}>
              {t.recordStart[debt.type]}
            </Button>
          </div>
        )}
        {/* the actions, then the entries last (owner 2026-12-08, audit 011) */}
        <div className="flex flex-wrap gap-2">
          {!debt.settled && <Button onClick={() => onRecord("repay")}>{t.repay}</Button>}
          <Button variant="outline" onClick={() => onRecord("more")}>
            {t.more}
          </Button>
          <Button variant="outline" onClick={onEdit}>
            {t.edit}
          </Button>
          {/* a debt such as a home loan will link to its asset once Assets is built (R3) */}
          <Button variant="outline" disabled title={t.soon}>
            {t.linkAsset}
            <span className="sr-only"> ({t.soon})</span>
          </Button>
        </div>
        <section aria-labelledby="debt-entries" className="flex flex-col gap-2">
          <h3 id="debt-entries" className="text-sm font-medium">
            {t.entries}
          </h3>
          {debt.entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noEntries}</p>
          ) : (
            <ul className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-xl border text-sm">
              {debt.entries.map((entry) => (
                <li key={entry.appId || `${entry.day}-${entry.amount}`} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="flex min-w-0 flex-col">
                    <span className="tabular-nums">{day(entry.day)}</span>
                    <span className="truncate text-xs text-muted-foreground">{accountName(entry.accountAppId)}</span>
                  </span>
                  <span className="flex items-center gap-2 tabular-nums">
                    {entry.appId === debt.initialTransactionAppId ? (
                      <Badge variant="outline">{t.started}</Badge>
                    ) : (
                      <Badge variant={repayment(entry.income) ? "secondary" : "outline"}>{repayment(entry.income) ? t.entryRepay : t.entryMore}</Badge>
                    )}
                    <SenText format={lookups.format}>{money(debt, entry.amount)}</SenText>
                  </span>
                  {/* money the debt's way may be the money it started with, entered by hand */}
                  {entry.appId && entry.appId !== debt.initialTransactionAppId && !repayment(entry.income) && (
                    <Button variant="ghost" size="sm" onClick={() => onStart(entry.appId)}>
                      {t.setStart}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
