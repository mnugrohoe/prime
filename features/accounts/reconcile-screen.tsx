import { TitleWithTip } from "@/components/info-tip";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { TopBarTitle } from "@/components/top-bar";
import { Card, CardContent } from "@/components/ui/card";
import { parseDay } from "@/lib/dates";
import { getDevice } from "@/lib/device";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireSession } from "@/features/auth";
import { TransactionsBoard } from "@/features/transactions";
import { getAccountWithBalance } from "./account.queries";
import { loadAccount } from "./accounts.data";
import { ReconcilePanel, ReconcileRange, ReconcileSummary } from "./reconcile-panel";
import { ReconcileProvider } from "./reconcile-state";
import { getRangeSums } from "./reconcile.queries";

// Reconcile (R1.8, docs/02-DESIGN.md §3.8): one account over a date range, Prime's sums next to the
// real balance on the last day, and one button that adds the Adjustment row for the difference. The
// server reads the first range from the URL (?from=&to=) and its sums; from then on the range, the sums
// and the typed balance are the page's state on the client (reconcile-state.tsx, owner 2026-12-08).

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateReconcileMetadata({ params }: { params: Params }): Promise<Metadata> {
  await requireSession();
  const [{ accounts: t }, account] = await Promise.all([getMessages(), getAccountWithBalance((await params).id)]);
  return { title: account ? t.reconcile.title.replace("{name}", account.name) : t.title };
}

/** The range from the URL, or this month up to today. A reversed or broken range falls back too. */
function rangeFrom(query: Record<string, string | string[] | undefined>, today: string): { from: string; to: string } {
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);
  const from = one(query.from);
  const to = one(query.to);
  if (from && to && parseDay(from) && parseDay(to) && from <= to) return { from, to };
  return { from: `${today.slice(0, 8)}01`, to: today };
}

export async function ReconcileScreen({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [data, device] = await Promise.all([loadAccount(id), getDevice()]);
  const { messages, locale, format, today, account } = data;
  const t = messages.accounts.reconcile;
  const { from, to } = rangeFrom(query, today);
  const sums = await getRangeSums(account.appId, parseDay(from)!, parseDay(to)!);
  const accountPath = localizePath(locale, `/accounts/${account.appId}`);
  const phone = device === "phone";
  const text = { t, common: messages.common, errors: messages.errors };

  const back = (
    <Link
      href={accountPath}
      className="-ml-2 flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-9"
    >
      <ArrowLeftIcon className="size-4" /> {account.name}
    </Link>
  );
  const header = (
    <header className="flex max-w-2xl flex-col gap-2">
      <TitleWithTip
        title={t.title.replace("{name}", account.name)}
        tip={t.description}
        aboutLabel={messages.common.aboutTip.replace("{title}", t.title.replace("{name}", account.name))}
        className="font-heading text-xl font-semibold"
      />
    </header>
  );
  const range = <ReconcileRange locale={intlLocales[locale]} maxYear={Number(today.slice(0, 4))} t={t} common={messages.common} />;
  const summary = <ReconcileSummary format={format} {...text} />;
  const helper = <ReconcilePanel format={format} {...text} />;
  const entriesTitle = (
    <h2 id="reconcile-entries" className="shrink-0 font-heading text-base font-semibold">
      {t.listTitle}
    </h2>
  );

  const state = {
    accountAppId: account.appId,
    currency: account.currency,
    path: `${accountPath}/reconcile`,
    initialRange: { from, to },
    initialSums: sums,
  };

  if (phone) {
    return (
      <ReconcileProvider {...state}>
        <div data-ux="phone" className="flex flex-col gap-5 p-4">
          <TopBarTitle title={t.title.replace("{name}", account.name)} />
          {back}
          {header}
          {range}
          {summary}
          {helper}
          <section aria-labelledby="reconcile-entries" className="flex flex-col gap-3">
            {entriesTitle}
            <TransactionsBoard filter={{ from, to, accountAppId: account.appId }} lockedAccountAppId={account.appId} />
          </section>
        </div>
      </ReconcileProvider>
    );
  }

  // Desktop (owner 2026-12-06): reconcile entries | reconcile helper. From lg the page is the window under the
  // top bar. Left: the title, then the entries, the only part that scrolls. Right, its own scroll: the dates,
  // Prime's numbers, the real balance with the Adjustment button, then the list's search and filters
  // (the list draws this layout, so its filters stay in its own state). Narrower, one column.
  return (
    <ReconcileProvider {...state}>
      <div data-ux="desktop" className="flex flex-col px-6 pt-4 pb-6 lg:h-[calc(100svh-var(--top-bar))]">
        <TopBarTitle title={t.title.replace("{name}", account.name)} />
        <TransactionsBoard
          filter={{ from, to, accountAppId: account.appId }}
          lockedAccountAppId={account.appId}
          fill
          head={
            <>
              {back}
              {header}
              {entriesTitle}
            </>
          }
          aside={
            <>
              <Card>
                <CardContent>{range}</CardContent>
              </Card>
              {summary}
              {helper}
            </>
          }
        />
      </div>
    </ReconcileProvider>
  );
}
