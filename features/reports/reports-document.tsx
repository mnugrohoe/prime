import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Messages } from "@/lib/i18n/messages";
import { formatMoney, type NumberFormat } from "@/lib/money";
import type { Report } from "./reports.data";
import type { ReportTab } from "./reports.rules";

// The report as a PDF (R4.6): what the selected tab shows, or every tab from its own page, as tables. Built with @react-pdf/renderer's
// own elements, not the DOM; reports.pdf.tsx renders it on the server.

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 9, fontFamily: "Helvetica", color: "#1f2937" },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  sub: { fontSize: 9, color: "#6b7280", marginBottom: 14 },
  heading: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 12, marginBottom: 6 },
  tiles: { flexDirection: "row", gap: 8, marginBottom: 6 },
  tile: { flexGrow: 1, flexBasis: 0, border: "1pt solid #e5e7eb", borderRadius: 4, padding: 8 },
  tileLabel: { color: "#6b7280", marginBottom: 2 },
  tileValue: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #e5e7eb", paddingVertical: 4 },
  head: { flexDirection: "row", borderBottom: "1pt solid #9ca3af", paddingVertical: 4, fontFamily: "Helvetica-Bold", color: "#4b5563" },
  name: { flexGrow: 2, flexBasis: 0 },
  num: { flexGrow: 1, flexBasis: 0, textAlign: "right" },
  red: { color: "#b91c1c" },
  note: { marginTop: 10, color: "#6b7280" },
  footer: { position: "absolute", bottom: 20, left: 36, right: 36, fontSize: 8, color: "#9ca3af", flexDirection: "row", justifyContent: "space-between" },
});

function Table({ head, rows }: { head: string[]; rows: { key: string; cells: string[]; negative?: boolean[] }[] }) {
  return (
    <View>
      <View style={styles.head} fixed>
        {head.map((h, i) => (
          <Text key={h} style={i === 0 ? styles.name : styles.num}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row.key} style={styles.row} wrap={false}>
          {row.cells.map((cell, i) => (
            <Text key={i} style={[i === 0 ? styles.name : styles.num, ...(row.negative?.[i] ? [styles.red] : [])]}>
              {cell}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export function ReportDocument({ report, tabs, t, people, format, locale, made }: { report: Report; /** One page section per tab, each starting on a new page. */ tabs: ReportTab[]; t: Messages["reports"]; people: Record<string, string>; format: NumberFormat; locale: string; made: string }) {
  const money = (n: number) => formatMoney(n, "IDR", format);
  const monthName = (key: string, style: "long" | "short" = "long") => new Intl.DateTimeFormat(locale, { month: style, year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
  const pct = (a: number, b: number) => (b === 0 ? "" : ` (${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)}%)`);
  const who = report.person ? people[report.person] : t.everyone;
  const page = (tab: ReportTab) => (
    <Page key={tab} size="A4" style={styles.page}>
      <Text style={styles.title}>
        {t.title}: {t.tabs[tab]}
      </Text>
      <Text style={styles.sub}>
        {monthName(report.month)} · {t.person}: {who}
      </Text>

      {tab === "cashflow" && (
        <>
          <View style={styles.tiles}>
            {(["income", "expense", "net"] as const).map((key) => (
              <View key={key} style={styles.tile}>
                <Text style={styles.tileLabel}>{t[key]}</Text>
                <Text style={[styles.tileValue, ...(key === "net" && report.cashflow.totals.net < 0 ? [styles.red] : [])]}>{money(report.cashflow.totals[key])}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.heading}>{t.byMonth}</Text>
          <Table
            head={[t.month, t.income, t.expense, t.net]}
            rows={[...report.cashflow.series].reverse().map((p) => ({ key: p.month, cells: [monthName(p.month, "short"), money(p.income), money(p.expense), money(p.net)], negative: [false, false, false, p.net < 0] }))}
          />
        </>
      )}

      {tab === "categories" &&
        (["expense", "income"] as const).map((side) => (
          <View key={side}>
            <Text style={styles.heading}>{t[side]}</Text>
            {report.categories[side].length === 0 ? (
              <Text>{t.empty}</Text>
            ) : (
              <Table
                head={side === "expense" ? [t.category, t.thisMonth, t.previous, t.budget] : [t.category, t.thisMonth, t.previous]}
                rows={report.categories[side].map((l) => ({
                  key: l.categoryAppId,
                  cells: [
                    l.name,
                    money(l.amount),
                    money(l.previous) + pct(l.amount, l.previous),
                    ...(side === "expense" ? [l.budget ? `${money(l.budget)} (${Math.round((l.amount / l.budget) * 100)}%)` : t.noBudget] : []),
                  ],
                  negative: [false, false, false, l.budget !== null && l.amount > l.budget],
                }))}
              />
            )}
          </View>
        ))}

      {tab === "accounts" &&
        (report.accounts.length === 0 ? (
          <Text>{t.empty}</Text>
        ) : (
          <Table
            head={[t.account, t.income, t.expense, t.net]}
            rows={report.accounts.map((a) => ({ key: a.accountAppId, cells: [a.name, money(a.income), money(a.expense), money(a.net)], negative: [false, false, false, a.net < 0] }))}
          />
        ))}

      {tab === "events" &&
        (report.events.length === 0 ? (
          <Text>{t.emptyEvents}</Text>
        ) : (
          <Table
            head={[t.event, t.thisMonth, t.window, t.budget]}
            rows={report.events.map((e) => ({ key: e.analyticsAccountAppId, cells: [e.name, money(e.month), money(e.window), e.budget ? money(e.budget) : "-"] }))}
          />
        ))}

      {tab === "wealth" && (
        <>
          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Text style={styles.tileLabel}>{t.wealthNow}</Text>
              <Text style={styles.tileValue}>{money(report.wealth.value)}</Text>
            </View>
          </View>
          <Text style={styles.note}>{t.wealthNote}</Text>
          {report.person && <Text style={styles.note}>{t.wealthHousehold}</Text>}
          <Text style={styles.heading}>{t.byAccount}</Text>
          <Table
            head={[t.account, t.tabs.wealth]}
            rows={[
              ...report.wealth.byAccount.map((a) => ({ key: a.accountAppId, cells: [a.name, money(a.value)], negative: [false, a.value < 0] })),
              ...(report.wealth.debts !== 0 ? [{ key: "debts", cells: [t.openDebts, money(report.wealth.debts)], negative: [false, report.wealth.debts < 0] }] : []),
            ]}
          />
          <Text style={styles.heading}>{t.byMonth}</Text>
          <Table
            head={[t.month, t.tabs.wealth, t.change]}
            rows={[...report.wealth.series].reverse().map((p, i, all) => {
              const before = all[i + 1]?.value;
              return { key: p.month, cells: [monthName(p.month, "short"), money(p.value), before === undefined ? "-" : money(p.value - before)], negative: [false, false, before !== undefined && p.value < before] };
            })}
          />
        </>
      )}

      {report.foreign && <Text style={styles.note}>{t.rateNote}</Text>}
      <View style={styles.footer} fixed>
        <Text>Prime · {made}</Text>
        <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </View>
    </Page>
  );
  const name = tabs.length === 1 ? t.tabs[tabs[0]!] : t.allTabs;
  return (
    <Document title={`${t.title} ${name} ${report.month}`} author="Prime">
      {tabs.map(page)}
    </Document>
  );
}
