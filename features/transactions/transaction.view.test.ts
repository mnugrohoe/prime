import { describe, expect, it } from "vitest";
import type { TransactionType } from "@/lib/domain";
import { amountSchema, splitInputSchema, transferInputSchema } from "./transaction.schema";
import { dayLabel, emptyFilter, fitsFilter, toListRows, toQueryFilter, withDraft, withoutDraft, withSavedId, mostUsedAccounts, transactionListsKey, transactionsKey, linkedFilter } from "./transaction.view";
import type { Transaction } from "./transaction.rules";

const id = (n: number) => `01890a5d-ac96-774b-bcce-b302099a80${String(n).padStart(2, "0")}`;
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

describe("amount", () => {
  it("is above 0 with at most 2 decimals", () => {
    expect(amountSchema.safeParse(65_252).success).toBe(true);
    expect(amountSchema.safeParse(10.25).success).toBe(true);
    expect(amountSchema.safeParse(10.255).success).toBe(false);
    expect(amountSchema.safeParse(0).success).toBe(false);
    expect(amountSchema.safeParse(-5).success).toBe(false);
    expect(amountSchema.safeParse(1_000_000_000_000).success).toBe(false);
  });
});

describe("transfer and split input", () => {
  const base = { date: "2026-12-06", person: "Suami", outCategoryAppId: id(1), inCategoryAppId: id(2) };

  it("refuses a transfer into an account it leaves", () => {
    const same = transferInputSchema.safeParse({
      ...base,
      from: [{ accountAppId: id(10), amount: 100 }],
      to: [{ accountAppId: id(10), amount: 100 }],
    });
    expect(same.success).toBe(false);
    const ok = transferInputSchema.safeParse({
      ...base,
      from: [{ accountAppId: id(10), amount: 100 }],
      to: [{ accountAppId: id(11), amount: 100 }],
    });
    expect(ok.success).toBe(true);
  });

  it("caps a transfer at 20 rows", () => {
    const lines = (start: number) => Array.from({ length: 10 }, (_, i) => ({ accountAppId: id(start + i), amount: 1 }));
    const fees = [{ accountAppId: id(60), amount: 1, categoryAppId: id(3) }];
    expect(transferInputSchema.safeParse({ ...base, from: lines(20), to: lines(40), fees }).success).toBe(false);
  });

  it("needs two lines to split", () => {
    const line = { categoryAppId: id(1), accountAppId: id(10), amount: 5 };
    expect(splitInputSchema.safeParse({ date: "2026-12-06", person: "Istri", lines: [line] }).success).toBe(false);
    expect(splitInputSchema.safeParse({ date: "2026-12-06", person: "Istri", lines: [line, line] }).success).toBe(true);
  });
});

describe("list filter", () => {
  it("sends the picked period's first and last day, narrowed by a fixed range", () => {
    expect(toQueryFilter(emptyFilter({ from: "2026-02-01", to: "2026-02-28" }))).toEqual({ from: utc(2026, 2, 1), to: utc(2026, 2, 28) });
    const ranged = toQueryFilter({ ...emptyFilter({ from: "2026-12-01", to: "2026-12-31" }), from: "2026-12-10", to: "2027-01-05", text: "  bensin " });
    expect(ranged).toEqual({ from: utc(2026, 12, 10), to: utc(2026, 12, 31), text: "bensin" });
  });

  it("sends nothing for all time with no filters", () => {
    expect(toQueryFilter(emptyFilter())).toEqual({});
  });

  it("keeps a zero amount bound", () => {
    expect(toQueryFilter({ ...emptyFilter(), minAmount: 0 })).toEqual({ minAmount: 0 });
  });
});

describe("day labels", () => {
  it("says Today and Yesterday, and adds the year only for another year", () => {
    const words = { today: "Today", yesterday: "Yesterday" };
    expect(dayLabel(utc(2026, 12, 6), "2026-12-06", words)).toBe("Today");
    expect(dayLabel(utc(2026, 12, 5), "2026-12-06", words)).toBe("Yesterday");
    expect(dayLabel(utc(2026, 12, 1), "2026-12-06", words)).toBe("Tue 1 Dec");
    expect(dayLabel(utc(2025, 12, 1), "2026-12-06", words)).toBe("Mon, 1 Dec 2025");
    expect(dayLabel(utc(2026, 12, 25), "2026-12-06", words)).toBe("Fri 25 Dec");
    expect(dayLabel(utc(2026, 12, 25), "2026-12-06", { ...words, scheduled: "Scheduled" })).toBe("Fri 25 Dec · Scheduled");
  });
});

describe("list rows", () => {
  const types: Record<string, TransactionType> = { out: "TRANSFER_OUT", in: "TRANSFER_IN", fee: "EXPENSE", food: "EXPENSE", pay: "INCOME" };
  const currencies: Record<string, "IDR" | "USD"> = { bca: "IDR", jago: "IDR", wise: "USD" };
  const row = (appId: string, categoryAppId: string, accountAppId: string, amount: number, groupId: string | null = null): Transaction => ({
    appId,
    date: utc(2026, 12, 6),
    person: "Suami",
    categoryAppId,
    accountAppId,
    amount,
    description: "",
    recurringAppId: null,
    debtAppId: null,
    analyticsAccountAppId: null,
    groupId,
    sourceType: null,
    sourceAppId: null,
    updatedAt: null,
  } as Transaction);
  const rows = (list: Transaction[]) => toListRows(list, (c) => types[c], (a) => currencies[a]);

  it("signs single rows by their category", () => {
    const [food, pay] = rows([row("a", "food", "bca", 50_000), row("b", "pay", "bca", 1_000_000)]);
    expect(food!.amount).toEqual({ value: -50_000, currency: "IDR" });
    expect([food!.tone, pay!.tone]).toEqual(["expense", "income"]);
  });

  it("collapses a transfer with a fee into one line showing what left", () => {
    const list = rows([row("o", "out", "bca", 100_000, "g"), row("i", "in", "jago", 100_000, "g"), row("f", "fee", "bca", 2_500, "g")]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: "group", tone: "transfer", amount: { value: -100_000, currency: "IDR" } });
    expect(list[0]!.subRows).toHaveLength(3);
  });

  it("totals a split, and leaves a split over two currencies without a total", () => {
    expect(rows([row("a", "food", "bca", 30_000, "s"), row("b", "food", "jago", 20_000, "s")])[0]!.amount).toEqual({ value: -50_000, currency: "IDR" });
    expect(rows([row("a", "food", "bca", 30_000, "s"), row("b", "food", "wise", 2, "s")])[0]!.amount).toBeNull();
  });

  it("shows a group with one leg in view as a plain row", () => {
    expect(rows([row("o", "out", "bca", 100_000, "g")])[0]!.kind).toBe("single");
  });
});

describe("a row shown before the server answers", () => {
  const base = { person: "Suami", categoryAppId: "food", accountAppId: "bca", description: "", recurringAppId: null, debtAppId: null, analyticsAccountAppId: null, groupId: null, sourceType: null, sourceAppId: null, updatedAt: null };
  const row = (appId: string, day: number, amount = 10): Transaction => ({ ...base, appId, date: utc(2026, 12, day), amount } as Transaction);
  const ids = (pages: { rows: Transaction[] }[]) => pages.map((p) => p.rows.map((r) => r.appId));

  it("goes in at the top of its day", () => {
    const pages = [{ rows: [row("a", 6), row("b", 5), row("c", 5), row("d", 3)], cursor: null }];
    expect(ids(withDraft(pages, row("new", 5), emptyFilter({ from: "2026-12-01", to: "2026-12-31" })))).toEqual([["a", "new", "b", "c", "d"]]);
    expect(ids(pages)).toEqual([["a", "b", "c", "d"]]);
  });

  it("moves an edited row to its new day", () => {
    const pages = [{ rows: [row("a", 6), row("b", 5)], cursor: "x" }, { rows: [row("c", 2)], cursor: null }];
    expect(ids(withDraft(pages, row("a", 1), emptyFilter({ from: "2026-12-01", to: "2026-12-31" })))).toEqual([["b"], ["c", "a"]]);
  });

  it("waits for its page when older than every loaded row and more pages follow", () => {
    const pages = [{ rows: [row("a", 6)], cursor: "x" }];
    expect(ids(withDraft(pages, row("new", 1), emptyFilter({ from: "2026-12-01", to: "2026-12-31" })))).toEqual([["a"]]);
  });

  it("stays out of a list whose filter does not take it", () => {
    const pages = [{ rows: [row("a", 6)], cursor: null }];
    expect(ids(withDraft(pages, row("new", 6), { ...emptyFilter({ from: "2026-11-01", to: "2026-11-30" }) }))).toEqual([["a"]]);
    expect(fitsFilter(row("x", 6, 50), { ...emptyFilter(), accountAppId: "jago" })).toBe(false);
    expect(fitsFilter(row("x", 6, 50), { ...emptyFilter(), text: "bensin" })).toBe(false);
    expect(fitsFilter(row("x", 6, 50), { ...emptyFilter(), minAmount: 60 })).toBe(false);
    expect(fitsFilter(row("x", 6, 50), { ...emptyFilter(), from: "2026-12-01", to: "2026-12-06" })).toBe(true);
    expect(fitsFilter(row("x", 6, 50), emptyFilter({ from: "2026-12-07", to: "2026-12-31" }))).toBe(false);
    expect(fitsFilter(row("x", 6, 50), emptyFilter({ from: "2026-12-06", to: "2026-12-06" }))).toBe(true);
  });

  it("keeps an edited row in a searched list while it saves; a new one waits for the server", () => {
    const pages = [{ rows: [row("a", 6)], cursor: null }];
    const searched = { ...emptyFilter(), text: "bensin" };
    expect(ids(withDraft(pages, row("a", 6, 70), searched))).toEqual([["a"]]);
    expect(ids(withDraft(pages, row("new", 6), searched))).toEqual([["a"]]);
  });

  it("takes the server's id once saved, or leaves when the saved row is already read", () => {
    const pages = [{ rows: [row("pending-1", 6), row("a", 5)], cursor: null }];
    expect(ids(withSavedId(pages, "pending-1", "real"))).toEqual([["real", "a"]]);
    const read = [{ rows: [row("pending-1", 6), row("real", 6)], cursor: null }];
    expect(ids(withSavedId(read, "pending-1", "real"))).toEqual([["real"]]);
    // an edit keeps its id
    expect(withSavedId(pages, "a", "a")).toBe(pages);
  });

  it("goes back after a failed save: a new row leaves, an edited row returns, another draft stays", () => {
    const before = [{ rows: [row("a", 6), row("b", 5, 10)], cursor: null }];
    const now = [{ rows: [row("a", 6), row("other", 5), row("new", 5), row("b", 2, 99)], cursor: null }];
    expect(ids(withoutDraft(now, before, "new"))).toEqual([["a", "other", "b"]]);
    const back = withoutDraft(now, before, "b");
    expect(ids(back)).toEqual([["a", "b", "other", "new"]]);
    expect(back[0]!.rows[1]!.amount).toBe(10);
    // a row hidden by the search still comes back: it was in this list
    expect(ids(withoutDraft([{ rows: [], cursor: null }], before, "a"))).toEqual([["a"]]);
  });
});

describe("query keys", () => {
  it("keeps every list under its own key, apart from other reads under transactions", () => {
    const key = transactionsKey(emptyFilter());
    expect(key.slice(0, 2)).toEqual([...transactionListsKey]);
    expect(key[0]).toBe("transactions");
    // Reconcile's sums and the graph use ["transactions", "reconcile" | "summary", ...]
    expect(transactionListsKey[1]).not.toBe("reconcile");
    expect(transactionListsKey[1]).not.toBe("summary");
  });
});

describe("mostUsedAccounts", () => {
  const account = (appId: string, active = true) => ({ appId, name: appId, active });
  it("puts the active accounts with the most rows first", () => {
    const accounts = [account("bca"), account("cash"), account("old", false), account("jago"), account("unused")];
    expect(mostUsedAccounts(accounts, { bca: 5, cash: 9, old: 50, jago: 5 }).map((a) => a.appId)).toEqual(["cash", "bca", "jago"]);
    expect(mostUsedAccounts(accounts, { bca: 1 }, 3).map((a) => a.appId)).toEqual(["bca"]);
  });
});

describe("linkedFilter", () => {
  const id = "0197a0d2-1111-7000-8000-000000000001";
  it("reads a budget's link and ignores anything else", () => {
    expect(linkedFilter(new URLSearchParams(`categories=${id},nope&from=2026-12-01&to=2026-12-31`))).toEqual({
      period: { from: "2026-12-01", to: "2026-12-31" },
      categories: { not: false, ids: [id] },
    });
    expect(linkedFilter(new URLSearchParams("add=EXPENSE&from=yesterday"))).toBeNull();
  });
});

