import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import type { AttentionItem } from "@/features/dashboard/dashboard-cards";
import type { Messages } from "@/lib/i18n/messages";
import { NotificationList } from "./notification-list";

// The reworked notifications page (owner 2026-12-18): sections of plain rows, no red notice boxes, a budget
// gone over with how much and its percent, furthest over first.
const text = en.dashboard.attention as unknown as Messages["dashboard"]["attention"];
const t = en.notifications as unknown as Messages["notifications"];
const items: AttentionItem[] = [
  { kind: "bill", key: "water", billAppId: "water", name: "PDAM", amount: 185_000, currency: "IDR", days: -3, overdue: true, missed: 1 },
  { kind: "card", key: "visa", name: "Visa", amount: 4_870_000, days: 2 },
  { kind: "budget", key: "kids", name: "Baby & Kids", spent: 1_030_000, budget: 1_000_000 },
  { kind: "budget", key: "admin", name: "Bank & Admin", spent: 436_000, budget: 100_000 },
];

describe("NotificationList", () => {
  it("lists overdue, this week and budgets as sections of plain rows", () => {
    const { container } = render(<NotificationList items={items} format="id" locale="en-GB" text={text} t={t} limit={20} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Overdue1", "This week1", "Budgets2"]);
    expect(container.querySelector('[role="alert"], [data-slot="alert"]')).toBeNull();
  });

  it("says how far a budget is over, furthest first, with its percent", () => {
    render(<NotificationList items={items} format="id" locale="en-GB" text={text} t={t} limit={20} />);
    const budgets = within(screen.getByRole("region", { name: /Budgets/ })).getAllByRole("listitem");
    expect(budgets[0]!.textContent).toContain("Bank & Admin");
    expect(budgets[0]!.textContent).toContain("Rp 336.000 over budget");
    expect(budgets[0]!.textContent).toContain("436%");
    expect(budgets[1]!.textContent).toContain("103%");
  });

  it("says all is clear when nothing needs a look", () => {
    render(<NotificationList items={[]} format="id" locale="en-GB" text={text} t={t} limit={20} />);
    expect(screen.getByRole("status").textContent).toContain(text.clear);
  });
});
