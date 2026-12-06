import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { TopBarTitle } from "@/components/top-bar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, parseDay, toIsoDay } from "@/lib/dates";
import { getDevice } from "@/lib/device";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/dictionaries";
import { formatMoney } from "@/lib/money";
import { requireSession } from "@/features/auth";
import { TransactionsBoard } from "@/features/transactions";
import { getAccountWithBalance } from "./account.queries";
import { loadAccount } from "./accounts.data";
import { ReconcilePanel, ReconcileRange } from "./reconcile-panel";
import { getRangeSums } from "./reconcile.queries";

// Reconcile (R1.8, docs/02-DESIGN.md §3.8): one account over a date range, Prime's sums next to the
// real balance on the last day, and one button that adds the Adjustment row for the difference. The
// range lives in the URL (?from=&to=), so a reload or a shared link shows the same range.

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
  const fromDay = parseDay(from)!;
  const toDay = parseDay(to)!;
  const sums = await getRangeSums(account.appId, fromDay, toDay, account.currency);
  const money = (amount: number) => formatMoney(amount, account.currency, format);
  const accountPath = localizePath(locale, `/accounts/${account.appId}`);
  const phone = device === "phone";
  const lines = [
    { label: t.before.replace("{date}", formatDate(fromDay)), value: money(sums.before) },
    { label: t.moneyIn, value: money(sums.moneyIn) },
    { label: t.moneyOut, value: money(sums.moneyOut) },
  ];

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
      <h1 className="font-heading text-xl font-semibold">{t.title.replace("{name}", account.name)}</h1>
      <p className="text-sm text-muted-foreground">{t.description}</p>
    </header>
  );
  const range = (
    <ReconcileRange
      key={`${from}_${to}`}
      from={from}
      to={to}
      path={`${accountPath}/reconcile`}
      locale={intlLocales[locale]}
      maxYear={Number(today.slice(0, 4))}
      t={t}
      common={messages.common}
    />
  );
  const summary = (
    <Card>
      <CardHeader>
        <CardTitle>{t.summary}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-2 text-sm">
          {lines.map((line) => (
            <div key={line.label} className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">{line.label}</dt>
              <dd className="tabular-nums">{line.value}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 border-t pt-2">
            <dt className="font-medium">{t.after.replace("{date}", formatDate(toDay))}</dt>
            <dd className="font-heading text-lg font-semibold tabular-nums">{money(sums.after)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">{t.entries.replace("{count}", String(sums.count))}</p>
      </CardContent>
    </Card>
  );
  const helper = (
    <Card>
      <CardContent>
        {/* keyed by the range and Prime's balance: a new range or a saved adjustment starts it empty */}
        <ReconcilePanel
          key={`${to}_${sums.after}`}
          accountAppId={account.appId}
          currency={account.currency}
          to={toIsoDay(toDay)}
          toLabel={formatDate(toDay)}
          after={sums.after}
          format={format}
          t={t}
          common={messages.common}
          errors={messages.errors}
        />
      </CardContent>
    </Card>
  );
  const entriesTitle = (
    <h2 id="reconcile-entries" className="shrink-0 font-heading text-base font-semibold">
      {t.listTitle}
    </h2>
  );

  if (phone) {
    return (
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
    );
  }

  // Desktop (owner 2026-12-06): reconcile entries | reconcile helper. From lg the page is the window under the
  // top bar: the title and dates top left, the entries under them take the rest of the height and are the
  // only part that scrolls, and the helper (Prime's numbers, the real balance, the Adjustment button) runs
  // down the right, in view while the rows are fixed. Narrower, one column: title, helper, entries.
  return (
    <div
      data-ux="desktop"
      className="grid gap-4 px-6 pt-4 pb-6 lg:h-[calc(100svh-var(--top-bar))] lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-6"
    >
      <TopBarTitle title={t.title.replace("{name}", account.name)} />
      <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
        {back}
        {header}
        {range}
      </div>
      <aside aria-label={t.summary} className="flex flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto">
        {summary}
        {helper}
      </aside>
      <section aria-labelledby="reconcile-entries" className="flex flex-col gap-3 lg:col-start-1 lg:row-start-2 lg:min-h-0">
        {entriesTitle}
        <TransactionsBoard filter={{ from, to, accountAppId: account.appId }} lockedAccountAppId={account.appId} fill />
      </section>
    </div>
  );
}
