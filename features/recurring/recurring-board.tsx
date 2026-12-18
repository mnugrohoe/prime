"use client";

import { SenText } from "@/components/money";
import { TitleWithTip } from "@/components/info-tip";
import { useEffect, useState } from "react";
import { PlusIcon, RefreshCwIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { FloatingAdd, useAddWatch } from "@/components/floating-add";
import { Button } from "@/components/ui/button";
import { FormSheetContent } from "@/components/device";
import { Sheet } from "@/components/ui/sheet";
import { EmptyState } from "@/components/states";
import { useViewMode, ViewSwitch } from "@/components/view-switch";
import { formatMoney } from "@/lib/money";
import { EntrySheet, prefilledEntry, type FormTarget, type Lookups } from "@/features/transactions/client";
import { billSections } from "./recurring.board";
import { AutoPayBadge, BillCalendar, BillCards, BillTable } from "./recurring-views";
import { useDevice } from "@/components/device";
import { scheduleText, type BillItem, type RecurringText } from "./recurring-parts";
import { BillDetail } from "./bill-detail";
import { RecurringForm } from "./recurring-form";
import { useDayText } from "@/components/day-text";
export { type RecurringText } from "./recurring-parts";
export { type BillItem } from "./recurring-parts";
export { scheduleText } from "./recurring-parts";

// Recurring bills (docs/02-DESIGN.md §3.10): Overdue, This week, Later this month, Later, Paid this
// month and Ended. A row opens the bill: its schedule, its history (Skipped for a period before the
// latest paid one, Q54) and Edit. Pay opens the transaction form with the bill's category, account,
// amount and link, dated inside the period it pays. One layout for both devices.

const modes = ["list", "cards", "calendar"] as const;

export function RecurringBoard({
  bills,
  debts,
  lookups,
  text,
}: {
  bills: BillItem[];
  /** Every debt, for names; `open` ones (not settled, not inactive) are offered in the form. */
  debts: { appId: string; name: string; open: boolean }[];
  lookups: Lookups;
  text: RecurringText;
}) {
  const day = useDayText();
  const { t } = text;
  const [open, setOpen] = useState<BillItem | null>(null);
  const [editing, setEditing] = useState<BillItem | "new" | null>(null);
  const { ref: addRef, gone: addGone } = useAddWatch();
  const [paying, setPaying] = useState<FormTarget | null>(null);
  const accountName = (id: string) => lookups.accounts.find((a) => a.appId === id)?.name ?? "—";
  // a bill is in its account's currency
  const money = (bill: Pick<BillItem, "accountAppId" | "isVariable">, amount: number) =>
    `${bill.isVariable ? "~" : ""}${formatMoney(amount, lookups.accounts.find((a) => a.appId === bill.accountAppId)?.currency ?? "IDR", lookups.format)}`;

  function pay(bill: BillItem) {
    if (!bill.payDay) return;
    setOpen(null);
    setPaying({
      kind: "copy",
      keepDate: true,
      keepLinks: true,
      title: t.payTitle,
      note: t.payNote.replace("{name}", bill.name).replace("{date}", day(bill.section === "overdue" ? bill.day! : (bill.nextDue ?? bill.payDay))),
      // paid today, whichever period it pays (owner 2026-12-08, audit 011)
      entry: prefilledEntry({
        date: lookups.today,
        person: lookups.defaultPerson,
        categoryAppId: bill.categoryAppId,
        accountAppId: bill.accountAppId,
        amount: bill.amount,
        description: bill.name,
        recurringAppId: bill.appId,
        debtAppId: bill.debtAppId,
      }),
    });
  }

  const payable = (bill: BillItem) => bill.payDay !== null && bill.section !== "paid" && bill.section !== "scheduled" && bill.section !== "ended";

  // Home's Pay (?pay=<bill>) opens that bill's payment once; the parameter then goes, so Back does not repeat it
  const [linked, setLinked] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("pay");
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the link once after hydration
    setLinked(id);
    params.delete("pay");
    const rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, []);
  useEffect(() => {
    if (!linked) return;
    const bill = bills.find((b) => b.appId === linked);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the link opens the payment once
    setLinked(null);
    if (bill && payable(bill)) pay(bill);
    else if (bill) setOpen(bill);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pay and payable read this render's bills
  }, [linked, bills]);
  const [view, setView] = useViewMode("recurring", modes, "list");
  const groups = billSections
    .map((section) => ({
      section,
      rows: bills
        .filter((b) => b.section === section)
        .sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999") || a.name.localeCompare(b.name)),
    }))
    .filter((g) => g.rows.length > 0);

  // a computer shows the list as a table with quick actions; a phone keeps the rows (owner 2026-12-09)
  const phone = useDevice() === "phone";
  const listSection = (section: BillItem["section"], rows: BillItem[]) => {
    return (
      <section key={section} aria-labelledby={`bills-${section}`} className="flex flex-col gap-2">
        <h2 id={`bills-${section}`} className={cn("text-sm font-medium", section === "overdue" && "text-destructive")}>
          {t.sections[section]}
        </h2>
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((bill) => (
            <li key={bill.appId} className="flex items-center gap-2 pr-3">
              <button
                type="button"
                onClick={() => setOpen(bill)}
                className="flex min-h-11 min-w-0 flex-1 items-start justify-between gap-4 py-2.5 pl-4 text-left outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring rounded-l-xl"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={cn("truncate text-sm font-medium", section === "ended" && "text-muted-foreground")}>{bill.name}</span>
                    {bill.autoPay && <AutoPayBadge label={t.autoPay} />}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
                    {bill.day &&
                      (section === "paid" ? t.paidOn : section === "scheduled" ? t.scheduledOn : t.due).replace("{date}", day(bill.day))}
                    {section === "paid" && bill.nextDue && <span>· {t.next.replace("{date}", day(bill.nextDue))}</span>}
                    {section === "ended" && scheduleText(bill, t, lookups.locale)}
                    {bill.missed > 1 && <Badge variant="destructive">{t.missed.replace("{count}", String(bill.missed))}</Badge>}
                    <span>· {accountName(bill.accountAppId)}</span>
                  </span>
                </span>
                {/* the amount stays beside the name; the dates wrap under it (audit 009 #8) */}
                <span className={cn("shrink-0 text-sm whitespace-nowrap tabular-nums", section === "paid" || section === "scheduled" || section === "ended" ? "text-muted-foreground" : "")}>
                  <SenText format={lookups.format}>{money(bill, bill.amount)}</SenText>
                </span>
              </button>
              {payable(bill) && (
                <Button size="sm" variant={section === "overdue" ? "default" : "outline"} onClick={() => pay(bill)} aria-label={`${t.pay} ${bill.name}`}>
                  {t.pay}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      {/* one header: title, then Add and the view switch in one row (audit 009 #5) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <TitleWithTip title={t.title} tip={t.description} aboutLabel={text.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <Button ref={addRef} onClick={() => setEditing("new")}>
            <PlusIcon /> {t.add}
          </Button>
          {bills.length > 0 && <ViewSwitch modes={modes} value={view} onChange={setView} text={text.views} />}
        </div>
      </header>
      <FloatingAdd label={t.add} onClick={() => setEditing("new")} show={addGone} />

      {bills.length === 0 ? (
        <EmptyState
          icon={<RefreshCwIcon />}
          caption={t.empty}
          action={
            <Button variant="outline" onClick={() => setEditing("new")}>
              <PlusIcon /> {t.add}
            </Button>
          }
        />
      ) : (
        <>
          {view === "list" &&
            groups.map(({ section, rows }) =>
              phone ? (
                listSection(section, rows)
              ) : (
                <BillTable
                  key={section}
                  section={section}
                  rows={rows}
                  text={text}
                  money={money}
                  accountName={accountName}
                  schedule={(bill) => scheduleText(bill, t, lookups.locale)}
                  onOpen={setOpen}
                  onPay={(bill) => (payable(bill) ? () => pay(bill) : null)}
                  onEdit={setEditing}
                />
              ),
            )}
          {view === "cards" && (
            <BillCards
              groups={groups}
              text={text}
              money={money}
              accountName={accountName}
              onOpen={setOpen}
              onPay={(bill) => (payable(bill) ? () => pay(bill) : null)}
            />
          )}
          {view === "calendar" && <BillCalendar bills={bills} lookups={lookups} text={text} money={money} onOpen={setOpen} />}
        </>
      )}
      {view !== "calendar" && bills.some((b) => b.isVariable) && <p className="text-xs text-muted-foreground">{t.variable}</p>}

      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <FormSheetContent className="sm:max-w-md">
          {open && (
            <BillDetail
              bill={open}
              debtName={debts.find((d) => d.appId === open.debtAppId)?.name ?? null}
              categoryName={lookups.categories.find((c) => c.appId === open.categoryAppId)?.name ?? "—"}
              accountName={accountName(open.accountAppId)}
              money={money}
              format={lookups.format}
              locale={lookups.locale}
              text={text}
              onPay={payable(open) ? () => pay(open) : null}
              onEdit={() => {
                setEditing(open);
                setOpen(null);
              }}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <Sheet open={editing !== null} onOpenChange={(next) => !next && setEditing(null)}>
        <FormSheetContent className="sm:max-w-lg">
          {editing !== null && (
            <RecurringForm
              key={editing === "new" ? "new" : editing.appId}
              bill={editing === "new" ? null : editing}
              debts={debts}
              lookups={lookups}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <EntrySheet target={paying} onClose={() => setPaying(null)} lookups={lookups} text={text.entry} />
    </div>
  );
}
