import { TitleWithTip } from "@/components/info-tip";
import type { Metadata } from "next";
import { CrumbList, TopBarTitle } from "@/components/top-bar";
import { parseDay } from "@/lib/dates";
import { getDevice } from "@/lib/device";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/dictionaries";
import { requireSession } from "@/features/auth";
import { TransactionsBoard } from "@/features/transactions";
import { getAccountWithBalance } from "./account.queries";
import { loadAccount } from "./accounts.data";
import { ReconcileBar } from "./reconcile-panel";
import { ReconcileProvider } from "./reconcile-state";
import { getRangeSums } from "./reconcile.queries";

// Reconcile (R1.8, docs/02-DESIGN.md §3.8): one account over a statement period, the statement balance
// beside the book balance on the last day, and one button that posts the adjustment for the difference. The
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

  const title = t.title.replace("{name}", account.name);
  const header = (
    <header className="flex max-w-2xl flex-col gap-2">
      <TitleWithTip title={title} tip={t.description} aboutLabel={messages.common.aboutTip.replace("{title}", title)} className="font-heading text-xl font-semibold" />
    </header>
  );
  const bar = <ReconcileBar locale={intlLocales[locale]} maxYear={Number(today.slice(0, 4))} format={format} {...text} />;
  // the way back is the trail Accounts › account › Reconcile (owner 2026-12-08: no back arrow)
  const parent = { label: account.name, href: `/accounts/${account.appId}` };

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
          <CrumbList
            locale={locale}
            label={messages.nav.topBar}
            crumbs={[{ label: messages.nav.items.accounts, href: "/accounts" }, parent, { label: t.button }]}
          />
          {header}
          {bar}
          <TransactionsBoard filter={{ from, to, accountAppId: account.appId }} lockedAccountAppId={account.appId} />
        </div>
      </ReconcileProvider>
    );
  }

  // Desktop (owner 2026-12-08, audit 011): the title, the reconcile row across the width, then the
  // entries in the same table as Transactions, its search and filters in its own toolbar. From lg the page
  // is the window under the top bar and the table is the part that scrolls.
  return (
    <ReconcileProvider {...state}>
      <div data-ux="desktop" className="flex flex-col px-6 pt-4 pb-6 lg:h-[calc(100svh-var(--top-bar))]">
        <TopBarTitle title={t.button} parent={parent} />
        <TransactionsBoard
          filter={{ from, to, accountAppId: account.appId }}
          lockedAccountAppId={account.appId}
          fill
          head={
            <>
              {header}
              {bar}
            </>
          }
        />
      </div>
    </ReconcileProvider>
  );
}
