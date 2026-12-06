import Link from "next/link";
import { Money } from "@/components/money";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/money";
import { FlowChart, HistoryChart } from "./account-charts-lazy";
import type { AccountData, AccountsData } from "./accounts.data";

// The dashboard panels of the accounts pages (owner request 2026-12-06): framed like Home's tiles
// (DESIGN.md §0, "cards with a small header holding a list, table or chart"). Server components; the
// charts inside load on the client.

export function Panel({
  id,
  title,
  hint,
  className,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={`flex min-w-0 flex-col rounded-xl border bg-card ${className ?? ""}`}>
      <div className="flex flex-col gap-0.5 border-b px-4 py-3">
        {/* a tile title, as on Home (DESIGN.md §4) */}
        <h2 id={id} className="font-heading text-base font-semibold">
          {title}
        </h2>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
    </section>
  );
}

function LoadFailed({ text }: { text: string }) {
  return (
    <p role="status" className="py-10 text-center text-sm text-muted-foreground">
      {text}
    </p>
  );
}

/** Wealth now, large, and how it got there. */
export function WealthPanel({ data, className }: { data: AccountsData; className?: string }) {
  const { messages, format, locale } = data;
  const t = messages.accounts.charts;
  return (
    <Panel id="accounts-wealth" title={t.wealth} hint={t.wealthHint} className={className}>
      <div className="flex flex-col gap-1">
        {/* a big number: 28 px, 32 px on a wide screen, as Home's net (DESIGN.md §4) */}
        <Money amount={data.wealth.now} currency="IDR" format={format} className="font-heading text-[28px] leading-tight font-semibold lg:text-[32px]" />
        {/* the page's other large number counts differently: say how, once (audit 007 #3) */}
        <p className="text-xs text-muted-foreground tabular-nums">{t.wealthVsTotal.replace("{total}", formatMoney(data.total, "IDR", format))}</p>
      </div>
      {data.wealth.series ? (
        <HistoryChart series={data.wealth.series} currency="IDR" format={format} locale={intlLocales[locale]} label={t.wealth} text={t} dateText={messages.common.dateRange} cancelText={messages.common.cancel} />
      ) : (
        <LoadFailed text={t.loadFailed} />
      )}
    </Panel>
  );
}

/** The accounts with money in them, largest first, as a sorted bar list (R4.5: a donut breaks the two-series rule). */
export function SharesPanel({ data, className, showTotal = true }: { data: AccountsData; className?: string; showTotal?: boolean }) {
  const { messages, format, locale } = data;
  const t = messages.accounts;
  const { top, other, belowZero } = data.shares;
  const percent = new Intl.NumberFormat(intlLocales[locale], { style: "percent", maximumFractionDigits: 0 });
  const rows = [
    ...top.map((s) => ({ key: s.appId, href: localizePath(locale, `/accounts/${s.appId}`), name: s.name, value: s.value, share: s.share })),
    ...(other ? [{ key: "other", href: null, name: t.charts.other.replace("{count}", String(other.count)), value: other.value, share: other.share }] : []),
  ];
  return (
    <Panel id="accounts-shares" title={t.charts.shares} hint={t.charts.sharesHint} className={className}>
      {showTotal && (
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">{t.total}</span>
          <Money amount={data.total} currency="IDR" format={format} className="font-heading text-xl font-semibold" />
          <span className="text-xs text-muted-foreground">{t.totalHint}</span>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t.charts.sharesEmpty}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {rows.map((row) => {
            const body = (
              <>
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate">{row.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatMoney(row.value, "IDR", format)} · {percent.format(row.share)}
                  </span>
                </span>
                <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.max(row.share * 100, 1)}%` }} />
                </span>
              </>
            );
            return (
              <li key={row.key}>
                {row.href ? (
                  <Link
                    href={row.href}
                    className="-mx-2 flex min-h-11 flex-col justify-center gap-1.5 rounded-md px-2 py-1.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="flex min-h-11 flex-col justify-center gap-1.5 py-1.5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {belowZero < 0 && (
        <p className="mt-auto border-t pt-3 text-xs text-muted-foreground tabular-nums">
          {t.charts.belowZero.replace("{amount}", formatMoney(belowZero, "IDR", format))}
        </p>
      )}
    </Panel>
  );
}

/** One account's balance over time. */
export function BalancePanel({ data, className }: { data: AccountData; className?: string }) {
  const { messages, format, locale, account } = data;
  const t = messages.accounts.charts;
  return (
    <Panel id="account-balance-history" title={t.balance} hint={t.balanceHint} className={className}>
      {data.history ? (
        <HistoryChart series={data.history} currency={account.currency} format={format} locale={intlLocales[locale]} label={messages.accounts.balance} text={t} dateText={messages.common.dateRange} cancelText={messages.common.cancel} />
      ) : (
        <LoadFailed text={t.loadFailed} />
      )}
    </Panel>
  );
}

/** This month and last month in three numbers each: in, out and the change. */
export function MonthPanel({ data, className }: { data: AccountData; className?: string }) {
  const { messages, format, account } = data;
  const t = messages.accounts.charts;
  const months = [
    { key: "this", title: t.thisMonth, flow: data.flows.at(-1)! },
    { key: "last", title: t.lastMonth, flow: data.flows.at(-2)! },
  ];
  return (
    <Panel id="account-months" title={t.months} className={className}>
      {months.map(({ key, title, flow }) => (
        <div key={key} className="flex flex-col gap-1">
          <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
          <dl className="flex flex-col divide-y">
            {[
              { key: "in", label: t.moneyIn, amount: flow.in, signed: false },
              { key: "out", label: t.moneyOut, amount: flow.out, signed: false },
              { key: "net", label: t.net, amount: flow.in - flow.out, signed: true },
            ].map((item) => (
              <div key={item.key} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-sm">{item.label}</dt>
                <dd>
                  <Money amount={item.amount} currency={account.currency} format={format} signed={item.signed} className="text-sm font-semibold" />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <p className="mt-auto text-xs text-muted-foreground">{messages.accounts.entries.replace("{count}", String(account.rowCount))}</p>
    </Panel>
  );
}

/** Money in against money out over the last months: fewer on a phone, so the bar labels stay apart. */
export function FlowPanel({ data, months, className }: { data: AccountData; months: number; className?: string }) {
  const { messages, format, locale, account } = data;
  const t = messages.accounts.charts;
  const points = data.flows.slice(-months);
  return (
    <Panel id="account-flows" title={t.flows} hint={t.flowsHint.replace("{count}", String(points.length))} className={className}>
      <FlowChart points={points} currency={account.currency} format={format} locale={intlLocales[locale]} text={t} />
    </Panel>
  );
}
