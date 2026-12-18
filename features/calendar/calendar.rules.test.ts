import { describe, expect, it } from "vitest";
import { billDayState, dateIn, dayNet, daysOf, monthItems, parseCalendarMonth, sortItems, type CalendarItem } from "./calendar.rules";

const at = (day: string) => new Date(`${day}T00:00:00Z`);

describe("parseCalendarMonth", () => {
  it("takes a real month", () => expect(parseCalendarMonth("2026-12")).toBe("2026-12"));
  it("refuses anything else", () => {
    for (const bad of [undefined, "", "2026-13", "2026-1", "26-12", "1999-01", "2026-12-01"]) expect(parseCalendarMonth(bad)).toBeNull();
  });
});

describe("dateIn", () => {
  it("places a one-off date only in its own month", () => {
    expect(dateIn({ date: at("2026-12-20"), repeat: "NONE", everyYears: 1 }, "2026-12")).toBe("2026-12-20");
    expect(dateIn({ date: at("2026-12-20"), repeat: "NONE", everyYears: 1 }, "2027-12")).toBeNull();
  });
  it("repeats a yearly date from its first year on", () => {
    const birthday = { date: at("1990-03-08"), repeat: "YEARLY" as const, everyYears: 1 };
    expect(dateIn(birthday, "2027-03")).toBe("2027-03-08");
    expect(dateIn(birthday, "1989-03")).toBeNull();
    expect(dateIn(birthday, "2027-04")).toBeNull();
  });
  it("keeps a repeat every N years on its own years", () => {
    const plate = { date: at("2024-02-10"), repeat: "YEARLY" as const, everyYears: 5 };
    expect(dateIn(plate, "2029-02")).toBe("2029-02-10");
    expect(dateIn(plate, "2027-02")).toBeNull();
  });
  it("moves 29 February to the 28th in a common year", () =>
    expect(dateIn({ date: at("2024-02-29"), repeat: "YEARLY", everyYears: 1 }, "2025-02")).toBe("2025-02-28"));
});

describe("sortItems", () => {
  const item = (key: string, day: string, kind: CalendarItem["kind"], state: CalendarItem["state"] = "due"): CalendarItem => ({
    key, kind, day, title: key, amount: null, accountAppId: null, state, href: "/",
  });
  it("orders by day, overdue first, then bills, services and dates", () =>
    expect(sortItems([item("d", "2026-12-02", "date"), item("b", "2026-12-02", "bill"), item("s", "2026-12-02", "service", "overdue"), item("a", "2026-12-01", "date")]).map((i) => i.key)).toEqual([
      "a",
      "s",
      "b",
      "d",
    ]));
});

describe("day totals", () => {
  it("reads a bill's history state", () => {
    expect(billDayState("OVERDUE")).toBe("overdue");
    expect(billDayState("PAID")).toBe("paid");
    expect(billDayState("SKIPPED")).toBe("skipped");
    expect(billDayState(undefined)).toBe("due");
  });
  it("gives in, out and net, zero for an empty day", () => {
    expect(dayNet({ in: 1000.4, out: 250 })).toEqual({ in: 1000, out: 250, net: 750 });
    expect(dayNet(undefined)).toEqual({ in: 0, out: 0, net: 0 });
  });
  it("lists every day of a month", () => {
    expect(daysOf("2026-02")).toHaveLength(28);
    expect(daysOf("2028-02").at(-1)).toBe("2028-02-29");
  });
});

describe("monthItems", () => {
  it("gathers the month's bills, dates and services", () => {
    const items = monthItems(
      {
        bills: [{ appId: "b1", name: "Internet", amount: 350000, accountAppId: "a1", days: [{ day: "2026-12-05", status: "PAID" }, { day: "2026-12-20" }, { day: "2027-01-05" }] }],
        dates: [
          { appId: "d1", title: "Ibu birthday", date: at("1960-12-08"), repeat: "YEARLY", everyYears: 1, active: true },
          { appId: "d2", title: "Old", date: at("2020-12-09"), repeat: "YEARLY", everyYears: 1, active: false },
        ],
        services: [
          { ruleAppId: "r1", name: "Brio: oil", due: "2026-12-03", overdue: true },
          { ruleAppId: "r2", name: "Brio: tyres", due: null, overdue: false },
        ],
      },
      "2026-12",
    );
    expect(items.map((i) => [i.day, i.kind, i.state])).toEqual([
      ["2026-12-03", "service", "overdue"],
      ["2026-12-05", "bill", "paid"],
      ["2026-12-08", "date", "due"],
      ["2026-12-20", "bill", "due"],
    ]);
  });
});
