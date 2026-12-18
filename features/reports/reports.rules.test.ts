import { describe, expect, it } from "vitest";
import {
  accountReport,
  cashFlow,
  categoryReport,
  eventReport,
  monthEnd,
  monthsUpTo,
  netUpTo,
  parseTab,
  pdfTabs,
  reportTabs,
  reportFacts,
  wealthByAccount,
  type ReportInput,
} from "./reports.rules";

const types: Record<string, string> = { salary: "INCOME", opening: "INCOME", food: "EXPENSE", snacks: "EXPENSE", fuel: "EXPENSE", move: "TRANSFER_OUT", office: "OFFICE_EXPENSE", adjust: "EXPENSE" };
const notInReports = new Set(["opening"]);
const rate: Record<string, number> = { idr: 1, usd: 16000 };
const rules = {
  typeOf: (id: string) => types[id],
  inReports: (id: string) => !notInReports.has(id),
  toIdr: (account: string, amount: number) => (account in rate ? amount * rate[account]! : null),
  person: null as string | null,
};
const row = (day: string, categoryAppId: string, amount: number, extra: Partial<ReportInput> = {}): ReportInput => ({
  day,
  categoryAppId,
  amount,
  accountAppId: "idr",
  analyticsAccountAppId: null,
  person: "Suami",
  ...extra,
});

const rows = [
  row("2026-11-03", "salary", 10_000_000),
  row("2026-11-10", "food", 2_000_000),
  row("2026-12-01", "opening", 50_000_000),
  row("2026-12-02", "salary", 12_000_000),
  row("2026-12-04", "food", 1_000_000, { person: "Istri" }),
  row("2026-12-05", "snacks", 250_000),
  row("2026-12-06", "move", 3_000_000),
  row("2026-12-07", "office", 400_000),
  row("2026-12-08", "adjust", 10_000),
  row("2026-12-09", "fuel", 20, { accountAppId: "usd", analyticsAccountAppId: "trip" }),
  row("2026-12-10", "fuel", 5, { accountAppId: "eur" }),
];

describe("reportFacts", () => {
  it("keeps income and expense in reports, adjustments too, in IDR", () => {
    const facts = reportFacts(rows, rules);
    expect(facts.map((f) => f.categoryAppId)).toEqual(["salary", "food", "salary", "food", "snacks", "adjust", "fuel"]);
    expect(facts.at(-1)!.idr).toBe(320_000);
  });
  it("narrows to one member", () => expect(reportFacts(rows, { ...rules, person: "Istri" }).map((f) => f.idr)).toEqual([1_000_000]));
});

describe("cashFlow", () => {
  it("sums by month, empty months at zero", () =>
    expect(cashFlow(reportFacts(rows, rules), ["2026-10", "2026-11", "2026-12"])).toEqual([
      { month: "2026-10", income: 0, expense: 0, net: 0 },
      { month: "2026-11", income: 10_000_000, expense: 2_000_000, net: 8_000_000 },
      { month: "2026-12", income: 12_000_000, expense: 1_580_000, net: 10_420_000 },
    ]));
});

describe("categoryReport", () => {
  const parentOf = (id: string) => (id === "snacks" ? "food" : null);
  it("groups subcategories, compares with the month before and shows budgets", () => {
    const report = categoryReport(reportFacts(rows, rules), "2026-12", "2026-11", parentOf, new Map([["snacks", 500_000], ["rent", 3_000_000]]));
    expect(report.expense).toEqual([
      { categoryAppId: "food", amount: 1_250_000, previous: 2_000_000, budget: 500_000 },
      { categoryAppId: "fuel", amount: 320_000, previous: 0, budget: null },
      { categoryAppId: "adjust", amount: 10_000, previous: 0, budget: null },
      { categoryAppId: "rent", amount: 0, previous: 0, budget: 3_000_000 },
    ]);
    expect(report.income).toEqual([{ categoryAppId: "salary", amount: 12_000_000, previous: 10_000_000, budget: null }]);
  });
  it("takes a group's own budget over its subcategories'", () =>
    expect(categoryReport(reportFacts(rows, rules), "2026-12", "2026-11", parentOf, new Map([["snacks", 500_000], ["food", 2_500_000]])).expense[0]!.budget).toBe(2_500_000));
});

describe("accountReport and eventReport", () => {
  it("sums each account's month", () =>
    expect(accountReport(reportFacts(rows, rules), "2026-12")).toEqual([
      { accountAppId: "idr", income: 12_000_000, expense: 1_260_000, net: 10_740_000 },
      { accountAppId: "usd", income: 0, expense: 320_000, net: -320_000 },
    ]));
  it("costs each event, money back taken off", () => {
    const facts = reportFacts([...rows, row("2026-11-20", "salary", 5, { accountAppId: "usd", analyticsAccountAppId: "trip" })], rules);
    expect(eventReport(facts, "2026-12")).toEqual([{ analyticsAccountAppId: "trip", month: 320_000, window: 240_000 }]);
  });
});

describe("wealth", () => {
  it("adds up each account's wealth rows up to a month, largest first", () => {
    const flows = { "2026-11": { idr: { wealth: 1000 }, usd: { wealth: 1 } }, "2026-12": { idr: { wealth: -1000 }, usd: { wealth: 1 } }, "2027-01": { usd: { wealth: 5 } } };
    expect(wealthByAccount(flows, rules.toIdr, "2026-12")).toEqual([{ accountAppId: "usd", value: 32_000 }]);
    expect(wealthByAccount(flows, rules.toIdr, "2026-11")).toEqual([{ accountAppId: "usd", value: 16_000 }, { accountAppId: "idr", value: 1000 }]);
  });
  it("sums the debt netting up to a day", () => expect(netUpTo(new Map([["2026-11-01", -100], ["2026-12-31", 40], ["2027-01-01", 7]]), "2026-12-31")).toBe(-60));
});

describe("helpers", () => {
  it("lists the months up to one", () => expect(monthsUpTo("2027-02", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]));
  it("ends a month", () => expect([monthEnd("2026-02"), monthEnd("2028-02"), monthEnd("2026-12")]).toEqual(["2026-02-28", "2028-02-29", "2026-12-31"]));
  it("reads the tab", () => expect([parseTab("wealth"), parseTab("nope"), parseTab(undefined)]).toEqual(["wealth", "cashflow", "cashflow"]));
  it("reads the PDF tabs: all is every tab in order, else the one tab", () => {
    expect(pdfTabs("all")).toEqual([...reportTabs]);
    expect([pdfTabs("events"), pdfTabs("nope"), pdfTabs(undefined)]).toEqual([["events"], ["cashflow"], ["cashflow"]]);
  });
});
