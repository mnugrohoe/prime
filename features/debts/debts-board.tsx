"use client";

import { SenText } from "@/components/money";
import { TitleWithTip } from "@/components/info-tip";
import { useState } from "react";
import { ChevronRightIcon, CreditCardIcon, HandCoinsIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";
import { FloatingAdd, useAddWatch } from "@/components/floating-add";
import { Button } from "@/components/ui/button";
import { FormSheetContent } from "@/components/device";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { EmptyState } from "@/components/states";
import { useViewMode, ViewSwitch } from "@/components/view-switch";
import { formatMoney } from "@/lib/money";
import { EntrySheet, prefilledEntry, type FormTarget, type Lookups } from "@/features/transactions/client";
import { saveDebt } from "./debt.actions";
import { DebtCards, DebtGraph } from "./debts-views";
import { debtCategoryName, debtTypes, type CardDebt } from "./debt.rules";
import { InstallmentForm } from "./installment-form";
import { type Action, type DebtItem, type DebtsText } from "./debts-parts";
import { DebtDetail } from "./debt-detail";
import { DebtForm } from "./debt-form";
import { useDayText } from "@/components/day-text";
export { type DebtsText } from "./debts-parts";
export { type DebtItem } from "./debts-parts";

// Debts (docs/02-DESIGN.md §3.10): what you owe and what is owed to you on top, then Borrowed, Lent and
// Settled. A row opens the debt: its entries, Record repayment, Record more and Edit. A new debt is not
// in an account yet: "Record the money" saves that entry and marks it as the one the debt started with,
// so it is not counted twice. One layout for both devices.

const modes = ["list", "cards", "graph"] as const;

/** What a repayment usually is: the last one (an installment), never above what is left; the rest when none yet. */
function repaymentGuess(debt: DebtItem): number {
  const back = debt.entries.find((e) => e.appId !== debt.initialTransactionAppId && (debt.type === "BORROWED" ? !e.income : e.income));
  return back ? Math.min(back.amount, debt.remaining) : debt.remaining;
}

export function DebtsBoard({
  debts,
  cards,
  cardsPath,
  lookups,
  text,
}: {
  debts: DebtItem[];
  /** Credit cards that owe money: listed here too, since Home calls it Card debt (redesign stage 4). */
  cards: CardDebt[];
  /** The Accounts page's address with the locale; a card opens its account there. */
  cardsPath: string;
  lookups: Lookups;
  text: DebtsText;
}) {
  const day = useDayText();
  const { t } = text;
  const [open, setOpen] = useState<DebtItem | null>(null);
  const [editing, setEditing] = useState<DebtItem | "new" | null>(null);
  const { ref: addRef, gone: addGone } = useAddWatch();
  const [recording, setRecording] = useState<{ target: FormTarget; debt: DebtItem; action: Action } | null>(null);
  const [installment, setInstallment] = useState(false);
  const hasCard = lookups.accounts.some((a) => a.active && a.type === "CREDIT_CARD");
  const currencyOf = (debt: DebtItem) => lookups.accounts.find((a) => a.appId === debt.accountAppId)?.currency ?? "IDR";
  const money = (debt: DebtItem, amount: number) => formatMoney(amount, currencyOf(debt), lookups.format);
  const fallbackAccount =
    lookups.accounts.find((a) => a.active && a.person === lookups.defaultPerson)?.appId ?? lookups.accounts.find((a) => a.active)?.appId ?? "";

  const percentText = (share: number) => new Intl.NumberFormat(lookups.locale, { style: "percent", maximumFractionDigits: 0 }).format(share);
  const open_ = debts.filter((d) => !d.settled);
  const owe = open_.filter((d) => d.type === "BORROWED").reduce((sum, d) => sum + d.remaining, 0);
  const owed = open_.filter((d) => d.type === "LENT").reduce((sum, d) => sum + d.remaining, 0);
  const [view, setView] = useViewMode("debts", modes, "list");
  const groups = [
    ...debtTypes.map((type) => ({ key: type, label: t.types[type], rows: open_.filter((d) => d.type === type) })),
    { key: "settled", label: t.settled, rows: debts.filter((d) => d.settled) },
  ];

  function record(debt: DebtItem, action: Action) {
    // the money the debt started with moves the same way as "more"
    const name = debtCategoryName(debt.type, action === "repay" ? "repay" : "more");
    const category = lookups.categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!category) {
      toast.add({ title: t.errors.category.replace("{name}", name), type: "error" });
      return;
    }
    setOpen(null);
    // a repayment of an installment is the bill's payment, so the bill counts it and does not charge it again
    const bill = action === "repay" ? debt.bill : null;
    setRecording({
      debt,
      action,
      target: {
        kind: "copy",
        keepLinks: true,
        title: action === "repay" ? t.repay : action === "more" ? t.more : t.recordStart[debt.type],
        note: (action === "repay" ? t.repayNote : action === "more" ? t.moreNote : t.startNote).replace("{name}", debt.name),
        // the money it started with is on the debt's date; the rest today
        keepDate: action === "start",
        entry: prefilledEntry({
          date: action === "start" ? debt.date : lookups.today,
          person: lookups.defaultPerson,
          categoryAppId: bill?.categoryAppId ?? category.appId,
          accountAppId: bill?.accountAppId ?? debt.accountAppId ?? fallbackAccount,
          amount: bill ? Math.min(bill.amount, debt.remaining) : action === "repay" ? repaymentGuess(debt) : action === "start" ? debt.amount : 0,
          recurringAppId: bill?.appId ?? null,
          description: debt.name,
          debtAppId: debt.appId,
        }),
      },
    });
  }

  /** Saves the debt with the entry it started with: a new one, or one already linked (picked in the list). */
  async function markStart(debt: DebtItem, appIds: string[]) {
    const first = appIds[0];
    if (!first) return;
    const saved = await saveDebt(debt.appId, {
      date: debt.date,
      type: debt.type,
      name: debt.name,
      description: debt.description ?? "",
      amount: debt.amount,
      accountAppId: debt.accountAppId ?? "",
      remarks: debt.remarks ?? "",
      initialTransactionAppId: first,
    });
    if (!saved.ok) toast.add({ title: text.errors[saved.error.code] ?? text.errors.STORAGE, type: "error" });
    else setOpen(null);
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      {/* one header: title, then Add and the view switch in one row (audit 009 #5) */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <TitleWithTip title={t.title} tip={t.description} aboutLabel={text.common.aboutTip.replace("{title}", t.title)} className="font-heading text-xl font-semibold" />
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Button ref={addRef} onClick={() => setEditing("new")}>
            <PlusIcon /> {t.add}
          </Button>
          {hasCard && (
            <Button variant="outline" onClick={() => setInstallment(true)}>
              <CreditCardIcon /> {t.installment.add}
            </Button>
          )}
          {debts.length > 0 && <ViewSwitch modes={modes} value={view} onChange={setView} text={text.views} />}
        </div>
      </header>
      <FloatingAdd label={t.add} onClick={() => setEditing("new")} show={addGone} />

      {debts.length === 0 ? (
        <EmptyState
          icon={<HandCoinsIcon />}
          caption={t.empty}
          action={
            <Button variant="outline" onClick={() => setEditing("new")}>
              <PlusIcon /> {t.add}
            </Button>
          }
        />
      ) : (
        <>
          {/* phone: one row per total, label and amount side by side, so a large sum never splits (audit 009 #3);
              a side at zero is left out while the other has money (redesign stage 4: a zero took a whole tile) */}
          <dl className={cn("grid gap-3 sm:gap-4", owe > 0 && owed > 0 && "sm:grid-cols-2")}>
            {(owe > 0 || owed === 0) && (
              <div className="flex items-baseline justify-between gap-4 rounded-xl border bg-card p-4 shadow-card sm:flex-col sm:justify-start sm:gap-1">
                <dt className="text-sm text-muted-foreground">{t.youOwe}</dt>
                <dd className="font-heading text-xl font-semibold whitespace-nowrap tabular-nums sm:text-2xl"><SenText format={lookups.format}>{formatMoney(owe, "IDR", lookups.format)}</SenText></dd>
              </div>
            )}
            {(owed > 0 || owe === 0) && (
              <div className="flex items-baseline justify-between gap-4 rounded-xl border bg-card p-4 shadow-card sm:flex-col sm:justify-start sm:gap-1">
                <dt className="text-sm text-muted-foreground">{t.owedToYou}</dt>
                <dd className="font-heading text-xl font-semibold whitespace-nowrap tabular-nums sm:text-2xl"><SenText format={lookups.format}>{formatMoney(owed, "IDR", lookups.format)}</SenText></dd>
              </div>
            )}
          </dl>
          {view === "cards" && <DebtCards groups={groups} text={text} money={money} onOpen={setOpen} />}
          {view === "graph" && <DebtGraph debts={open_} text={text} money={money} onOpen={setOpen} />}
          {view === "list" &&
            groups.map(({ key, label, rows }) => {
              if (rows.length === 0) return null;
              const list = (
                // a card per debt in a grid, not full-width rows (owner 2026-12-08, audit 011)
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {rows.map((debt) => {
                    const share = debt.principal > 0 ? Math.min(1, debt.repaid / debt.principal) : 0;
                    return (
                      <li key={debt.appId}>
                        <button
                          type="button"
                          onClick={() => setOpen(debt)}
                          className="flex h-full min-h-11 w-full flex-col gap-2 rounded-xl border bg-card p-4 text-left shadow-card outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <span className="flex min-w-0 flex-col gap-0.5">
                              <span className={cn("truncate text-sm font-medium", debt.settled && "text-muted-foreground")}>{debt.name}</span>
                              <span className="truncate text-xs text-muted-foreground">
                                {[key === "settled" ? t.types[debt.type] : null, t.since.replace("{date}", day(debt.date)), debt.description]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </span>
                            <span className="text-sm tabular-nums">
                              <SenText format={lookups.format}>
                                {debt.settled
                                  ? money(debt, debt.principal)
                                  : t.remainingOf.replace("{remaining}", money(debt, debt.remaining)).replace("{principal}", money(debt, debt.principal))}
                              </SenText>
                            </span>
                          </span>
                          {!debt.settled && (
                            <>
                              <span aria-hidden className="h-1.5 rounded-full bg-muted">
                                <span className="block h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
                              </span>
                              {/* the bar says how far; the line says it in words, with the monthly charge of an installment */}
                              <span className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
                                <span>{t.repaidShare.replace("{percent}", percentText(share))}</span>
                                {debt.bill && (
                                  <span>
                                    <SenText format={lookups.format}>{t.perMonth.replace("{amount}", money(debt, debt.bill.amount))}</SenText>
                                  </span>
                                )}
                              </span>
                            </>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              );
              return key === "settled" ? (
                // settled debts wait behind a disclosure, quiet (redesign stage 4)
                <details key={key} className="group flex flex-col gap-2">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    <ChevronRightIcon aria-hidden className="size-4 transition-transform group-open:rotate-90" />
                    {t.settledCount.replace("{count}", String(rows.length))}
                  </summary>
                  <div className="mt-2">{list}</div>
                </details>
              ) : (
                <section key={key} aria-labelledby={`debts-${key}`} className="flex flex-col gap-2">
                  <h2 id={`debts-${key}`} className="text-sm font-medium">
                    {label}
                  </h2>
                  {list}
                </section>
              );
            })}
          {view === "list" && cards.length > 0 && (
            <section aria-labelledby="debts-cards" className="flex flex-col gap-2">
              <TitleWithTip as="h2" id="debts-cards" title={t.cardsTitle} tip={t.cardsHint} aboutLabel={text.common.aboutTip.replace("{title}", t.cardsTitle)} className="text-sm font-medium" />
              <ul className="flex flex-col divide-y rounded-xl border bg-card shadow-card">
                {cards.map((card) => (
                  <li key={card.appId}>
                    <Link
                      href={`${cardsPath}/${card.appId}`}
                      className="flex min-h-12 items-center gap-3 px-4 py-2.5 text-sm outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    >
                      <CreditCardIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate font-medium">{card.name}</span>
                        <span className="truncate text-xs text-muted-foreground">{card.due ? t.cardDue.replace("{date}", day(card.due)) : t.cardNoDay}</span>
                      </span>
                      <span className="tabular-nums whitespace-nowrap">
                        <SenText format={lookups.format}>{formatMoney(card.owed, card.currency, lookups.format)}</SenText>
                      </span>
                      <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <FormSheetContent className="sm:max-w-md">
          {open && (
            <DebtDetail
              debt={open}
              money={money}
              lookups={lookups}
              text={text}
              onRecord={(action) => record(open, action)}
              onStart={(appId) => markStart(open, [appId])}
              onEdit={() => {
                setEditing(open);
                setOpen(null);
              }}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <Sheet open={installment} onOpenChange={setInstallment}>
        <FormSheetContent className="sm:max-w-md">
          {installment && <InstallmentForm lookups={lookups} text={text} onDone={() => setInstallment(false)} />}
        </FormSheetContent>
      </Sheet>

      <Sheet open={editing !== null} onOpenChange={(next) => !next && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <DebtForm
              key={editing === "new" ? "new" : editing.appId}
              debt={editing === "new" ? null : editing}
              lookups={lookups}
              text={text}
              onDone={() => setEditing(null)}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <EntrySheet
        target={recording?.target ?? null}
        onClose={() => setRecording(null)}
        onSaved={(appIds) => {
          if (recording?.action === "start") void markStart(recording.debt, appIds);
        }}
        lookups={lookups}
        text={text.entry}
      />
    </div>
  );
}
