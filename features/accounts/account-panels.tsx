import { TitleWithTip } from "@/components/info-tip";
import Link from "next/link";
import { Money, SenText } from "@/components/money";
import { intlLocales, localizePath } from "@/lib/i18n/config";
import { formatMoney, formatMoneyShort } from "@/lib/money";
import { FlowChart, HistoryChart } from "./account-charts-lazy";
import { FlowSheet } from "./flow-sheet";
import type { AccountData, AccountsData } from "./accounts.data";

// The dashboard panels of the accounts pages (owner request 2026-12-06): framed like Home's tiles
// (DESIGN.md §0, "cards with a small header holding a list, table or chart"). Server components; the
// charts inside load on the client.

export function Panel({
  id,
  title,
  hint,
  aboutTip,
  className,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  /** "About {title}", from the common messages. */
  aboutTip: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={`flex min-w-0 flex-col rounded-xl border bg-card shadow-card ${className ?? ""}`}>
      <div className="border-b px-4 py-2">
        {/* a tile title, as on Home (DESIGN.md §4); its explanation in a tip (Clean screens, §5) */}
        <TitleWithTip as="h2" id={id} title={title} tip={hint} aboutLabel={aboutTip.replace("{title}", title)} className="font-heading text-base font-semibold" />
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

/**
 * Wealth now, large, with its parts under it (the money in accounts, what others owe the household, what
 * it owes), so a negative number explains itself, then how it got there. A phone puts the number and its
 * parts first and the chart under the accounts (`part`).
 */
export function WealthPanel({ data, className, part = "all" }: { data: AccountsData; className?: string; part?: "all" | "now" | "history" }) {
  const { messages, format, locale } = data;
  const t = messages.accounts.charts;
  const { parts } = data.wealth;
  const lines = [
    { key: "accounts", label: t.inAccounts, amount: parts.accounts, show: true },
    { key: "lent", label: t.owedToYou, amount: parts.lent, show: parts.lent !== 0 },
    { key: "borrowed", label: t.youOwe, amount: -parts.borrowed, show: parts.borrowed !== 0 },
  ].filter((line) => line.show);
  const chart = data.wealth.series ? (
    <HistoryChart series={data.wealth.series} currency="IDR" format={format} locale={intlLocales[locale]} label={t.wealth} text={t} dateText={messages.common.dateRange} cancelText={messages.common.cancel} />
  ) : (
    <LoadFailed text={t.loadFailed} />
  );
  if (part === "history")
    return (
      <Panel id="accounts-wealth-history" title={t.wealthHistory} hint={t.wealthHint} aboutTip={messages.common.aboutTip} className={className}>
        {chart}
      </Panel>
    );
  return (
    <Panel id="accounts-wealth" title={t.wealth} hint={t.wealthHint} aboutTip={messages.common.aboutTip} className={className}>
      <div className="flex flex-col gap-2">
        {/* a big number: 28 px, 32 px on a wide screen, as Home's net (DESIGN.md §4) */}
        <Money amount={data.wealth.now} currency="IDR" format={format} className="font-heading text-[28px] leading-tight font-semibold lg:text-[32px]" />
        {/* the parts only when there is more than one: a single line would repeat the number */}
        {lines.length > 1 && (
          <dl className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2 text-sm">
            {lines.map((line) => (
              <div key={line.key} className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">{line.label}</dt>
                <dd className="tabular-nums">
                  <SenText format={format}>{formatMoney(line.amount, "IDR", format)}</SenText>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {part === "all" && chart}
    </Panel>
  );
}

/**
 * The accounts with money in them, largest first, as a sorted bar list (R4.5: a donut breaks the two-series rule).
 * On a phone (owner 2026-12-10) the name keeps the top line, and the amount, shortened (3,8 jt), and the
 * share sit smaller under the bar's right end.
 */
export function SharesPanel({ data, className, phone = false }: { data: AccountsData; className?: string; phone?: boolean }) {
  const { messages, format, locale } = data;
  const t = messages.accounts;
  const { top, other, belowZero } = data.shares;
  const percent = new Intl.NumberFormat(intlLocales[locale], { style: "percent", maximumFractionDigits: 0 });
  const rows = [
    ...top.map((s) => ({ key: s.appId, href: localizePath(locale, `/accounts/${s.appId}`), name: s.name, value: s.value, share: s.share })),
    ...(other ? [{ key: "other", href: null, name: t.charts.other.replace("{count}", String(other.count)), value: other.value, share: other.share }] : []),
  ];
  return (
    <Panel id="accounts-shares" title={t.charts.shares} hint={t.charts.sharesHint} aboutTip={messages.common.aboutTip} className={className}>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t.charts.sharesEmpty}</p>
      ) : phone ? (
        <ul className="flex flex-col">
          {rows.map((row) => {
            const body = (
              <>
                <span className="truncate text-sm">{row.name}</span>
                <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.max(row.share * 100, 1)}%` }} />
                </span>
                <span className="flex items-baseline justify-end gap-1 text-xs tabular-nums">
                  <span>{formatMoneyShort(row.value, "IDR", format, intlLocales[locale])}</span>
                  <span className="w-9 text-right text-muted-foreground">{percent.format(row.share)}</span>
                </span>
              </>
            );
            const cell = "flex min-h-11 flex-col gap-1.5 py-1.5";
            return (
              <li key={row.key}>
                {row.href ? (
                  <Link href={row.href} className={`${cell} -mx-2 rounded-md px-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring`}>
                    {body}
                  </Link>
                ) : (
                  <div className={cell}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        // a grid: name, amount and share line up in columns, each row's bar under it (owner 2026-12-08, audit 011)
        <ul className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3">
          {rows.map((row) => {
            const body = (
              <>
                <span className="truncate text-sm">{row.name}</span>
                <span className="text-right text-sm tabular-nums">
                  <SenText format={format}>{formatMoney(row.value, "IDR", format)}</SenText>
                </span>
                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{percent.format(row.share)}</span>
                <span aria-hidden className="col-span-3 block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.max(row.share * 100, 1)}%` }} />
                </span>
              </>
            );
            const cell = "col-span-3 grid min-h-11 grid-cols-subgrid items-baseline gap-y-1.5 py-1.5";
            return (
              <li key={row.key} className="col-span-3 grid grid-cols-subgrid">
                {row.href ? (
                  <Link href={row.href} className={`${cell} -mx-2 rounded-md px-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring`}>
                    {body}
                  </Link>
                ) : (
                  <div className={cell}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {belowZero < 0 && (
        <p className="mt-auto border-t pt-3 text-xs text-muted-foreground tabular-nums">
          <SenText format={format}>{t.charts.belowZero.replace("{amount}", formatMoney(belowZero, "IDR", format))}</SenText>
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
    <Panel id="account-balance-history" title={t.balance} hint={t.balanceHint} aboutTip={messages.common.aboutTip} className={className}>
      {data.history ? (
        <HistoryChart series={data.history} currency={account.currency} format={format} locale={intlLocales[locale]} label={messages.accounts.balance} text={t} dateText={messages.common.dateRange} cancelText={messages.common.cancel} clean />
      ) : (
        <LoadFailed text={t.loadFailed} />
      )}
    </Panel>
  );
}

/**
 * Month by month, redesigned (owner 2026-12-08, audit 011: "I don't like comparing two cards"): one plain
 * table of the last six months, newest first: what came in, what went out and the change. A savings
 * account also shows its gain or loss, what it earned by itself (interest, fees, a change in value),
 * without the money moved in or out and the opening balance, and the sum of those months on top.
 */
export function MonthPanel({ data, className, phone = false }: { data: AccountData; className?: string; phone?: boolean }) {
  const { messages, format, account, locale } = data;
  const t = messages.accounts.charts;
  const savings = account.type === "SAVINGS";
  const months = data.flows.slice(-6).reverse();
  // "Dec 26", as the cash flow chart names its months: a narrow card keeps room for the amounts
  const name = new Intl.DateTimeFormat(intlLocales[locale], { month: "short", year: "2-digit", timeZone: "UTC" });
  const gain = data.flows.reduce((sum, f) => sum + f.gain, 0);
  const base = account.balance - gain;
  const gainShare = new Intl.NumberFormat(intlLocales[locale], { style: "percent", maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(base > 0 ? gain / base : 0);
  // a phone shows them short, as "Where the money is" does, so four columns fit (audit 013 A4)
  const money = (amount: number, signed = false) =>
    phone ? (
      <span className="text-sm whitespace-nowrap tabular-nums" title={formatMoney(amount, account.currency, format)}>
        {signed && amount > 0 ? "+" : ""}
        {formatMoneyShort(amount, account.currency, format, intlLocales[locale])}
      </span>
    ) : (
      <Money amount={amount} currency={account.currency} format={format} signed={signed} className="text-sm" />
    );
  return (
    <Panel id="account-months" title={t.months} hint={savings ? t.gainHint : undefined} aboutTip={messages.common.aboutTip} className={className}>
      {savings && (
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted-foreground">{t.gainYear}</span>
          <span className="flex items-baseline gap-2">
            <Money amount={gain} currency={account.currency} format={format} signed tone={gain < 0 ? "expense" : "income"} className="font-heading text-xl font-semibold" />
            <span className="text-sm text-muted-foreground tabular-nums">{gainShare}</span>
          </span>
        </div>
      )}
      {/* the table never runs past the card: on a narrow screen it scrolls inside it (owner 2026-12-10) */}
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className="py-1.5 text-left font-medium">{t.month}</th>
              <th scope="col" className="py-1.5 text-right font-medium">{t.moneyIn}</th>
              <th scope="col" className="py-1.5 text-right font-medium">{t.moneyOut}</th>
              <th scope="col" className="py-1.5 text-right font-medium">{savings ? t.gain : t.net}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {months.map((flow) => (
              <tr key={flow.month}>
                <th scope="row" className="py-2 text-left font-normal whitespace-nowrap">{name.format(new Date(`${flow.month}-01T00:00:00Z`))}</th>
                <td className="py-2 pl-2 text-right">{money(flow.in)}</td>
                <td className="py-2 pl-2 text-right">{money(flow.out)}</td>
                <td className="py-2 pl-2 text-right font-medium">{money(savings ? flow.gain : flow.in - flow.out, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {phone && <FlowSheet title={t.flows} chart={{ points: data.flows, currency: account.currency, format, locale: intlLocales[locale], text: t }} />}
    </Panel>
  );
}

/** Inflow against outflow by month: the chart shows as many of the last months as its width holds. */
export function FlowPanel({ data, className }: { data: AccountData; className?: string }) {
  const { messages, format, locale, account } = data;
  const t = messages.accounts.charts;
  return (
    <Panel id="account-flows" title={t.flows} hint={t.flowsHint} aboutTip={messages.common.aboutTip} className={className}>
      <FlowChart points={data.flows} currency={account.currency} format={format} locale={intlLocales[locale]} text={t} />
    </Panel>
  );
}
