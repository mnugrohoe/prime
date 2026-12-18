import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import { ReportDocument } from "./reports-document";
import { pdfTabs, reportTabs } from "./reports.rules";
import type { Report } from "./reports.data";

// The PDF (R4.6) is made with @react-pdf/renderer under React 19 (Q88): each tab renders to a real PDF in Node.

const series = ["2026-11", "2026-12"].map((month, i) => ({ month, income: 10_000_000 + i, expense: 4_000_000, net: 6_000_000 + i }));
const report: Report = {
  month: "2026-12",
  previous: "2026-11",
  months: ["2026-11", "2026-12"],
  person: "Istri",
  cashflow: { totals: series[1]!, series },
  categories: {
    income: [{ categoryAppId: "c1", name: "Salary", amount: 10_000_001, previous: 10_000_000, budget: null }],
    expense: [{ categoryAppId: "c2", name: "Groceries", amount: 2_600_000, previous: 2_000_000, budget: 2_500_000 }],
  },
  accounts: [{ accountAppId: "a1", name: "BCA", income: 10_000_001, expense: 4_000_000, net: 6_000_001 }],
  events: [{ analyticsAccountAppId: "e1", name: "Bali trip", month: 1_500_000, window: 3_000_000, budget: 5_000_000 }],
  wealth: { value: 180_000_000, series: [{ month: "2026-11", value: 175_000_000 }, { month: "2026-12", value: 180_000_000 }], debts: -10_000_000, byAccount: [{ accountAppId: "a1", name: "BCA", value: 190_000_000 }] },
  foreign: true,
};

describe("report PDF", () => {
  for (const tab of reportTabs) {
    it(`renders the ${tab} tab`, async () => {
      const file = await renderToBuffer(
        createElement(ReportDocument, { report, tabs: [tab], t: en.reports, people: en.people, format: "id", locale: "en-GB", made: "2026-12-18" }) as Parameters<typeof renderToBuffer>[0],
      );
      expect(file.subarray(0, 5).toString()).toBe("%PDF-");
      expect(file.length).toBeGreaterThan(1000);
    });
  }

  it("renders every tab in one PDF, one page each at least", async () => {
    const one = await renderToBuffer(
      createElement(ReportDocument, { report, tabs: ["cashflow"], t: en.reports, people: en.people, format: "id", locale: "en-GB", made: "2026-12-18" }) as Parameters<typeof renderToBuffer>[0],
    );
    const all = await renderToBuffer(
      createElement(ReportDocument, { report, tabs: pdfTabs("all"), t: en.reports, people: en.people, format: "id", locale: "en-GB", made: "2026-12-18" }) as Parameters<typeof renderToBuffer>[0],
    );
    const pages = (file: Buffer) => file.toString("latin1").match(/\/Type\s*\/Page[^s]/g)?.length ?? 0;
    expect(all.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pages(one)).toBe(1);
    expect(pages(all)).toBeGreaterThanOrEqual(reportTabs.length);
  });
});
