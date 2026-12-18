"use client";

import { SenText } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { type NumberFormat } from "@/lib/money";
import { scheduleText, type BillItem, type RecurringText } from "./recurring-parts";
import { useDayText } from "@/components/day-text";

export function BillDetail({
  bill,
  debtName,
  categoryName,
  accountName,
  money,
  format,
  locale,
  text,
  onPay,
  onEdit,
}: {
  bill: BillItem;
  debtName: string | null;
  categoryName: string;
  accountName: string;
  money: (bill: Pick<BillItem, "accountAppId" | "isVariable">, amount: number) => string;
  format: NumberFormat;
  locale: string;
  text: RecurringText;
  onPay: (() => void) | null;
  onEdit: () => void;
}) {
  const day = useDayText();
  const { t } = text;
  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader>
        <SheetTitle>{bill.name}</SheetTitle>
        <SheetDescription className="tabular-nums">
          <SenText format={format}>{money(bill, bill.amount)}</SenText> · {scheduleText(bill, t, locale)}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t.category}</dt>
          <dd>{categoryName}</dd>
          <dt className="text-muted-foreground">{t.account}</dt>
          <dd>{accountName}</dd>
          <dt className="text-muted-foreground">{t.startDate}</dt>
          <dd className="tabular-nums">
            {day(bill.startDate)}
            {bill.endDate && ` – ${day(bill.endDate)}`}
          </dd>
          {debtName && (
            <>
              <dt className="text-muted-foreground">{t.debt}</dt>
              <dd>{debtName}</dd>
            </>
          )}
          {bill.remarks && (
            <>
              <dt className="text-muted-foreground">{t.remarks}</dt>
              <dd>{bill.remarks}</dd>
            </>
          )}
        </dl>
        {/* the actions come before the history (owner 2026-12-08, audit 011) */}
        <div className="flex flex-wrap gap-2">
          {onPay && <Button onClick={onPay}>{t.payTitle}</Button>}
          <Button variant="outline" onClick={onEdit}>
            {t.edit}
          </Button>
        </div>
        <section aria-labelledby="bill-history" className="flex flex-col gap-2">
          <h3 id="bill-history" className="text-sm font-medium">
            {t.history}
          </h3>
          {bill.history.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noHistory}</p>
          ) : (
            <ul className="flex max-h-72 flex-col divide-y overflow-y-auto rounded-xl border text-sm">
              {bill.history.map((period) => (
                <li key={period.due} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="flex min-w-0 flex-col tabular-nums">
                    <span className="whitespace-nowrap">{t.due.replace("{date}", day(period.due))}</span>
                    {period.paidDay && (
                      <span className="text-xs whitespace-nowrap text-muted-foreground">
                        {t.paidOn.replace("{date}", day(period.paidDay))} · <SenText format={format}>{money({ ...bill, isVariable: false }, period.paidAmount ?? 0)}</SenText>
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge variant={period.status === "OVERDUE" ? "destructive" : period.status === "PAID" ? "secondary" : "outline"}>{t.status[period.status]}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
