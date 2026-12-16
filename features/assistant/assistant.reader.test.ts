import { describe, expect, it } from "vitest";
import { brief, decide, followUp, readMessage, routeMessage, wantsMore, type ReaderContext } from "./assistant.reader";

const category = (appId: string, name: string, keywords: string[] = [], over: Partial<ReaderContext["categories"][number]> = {}) => ({
  appId,
  name,
  fullName: name,
  type: "EXPENSE",
  active: true,
  keywords,
  group: false,
  ...over,
});

const context: ReaderContext = {
  today: new Date("2026-12-15T00:00:00Z"),
  accounts: [
    { appId: "a-bca", name: "BCA Savings", active: true },
    { appId: "a-bcc", name: "BCA Credit", active: true },
    { appId: "a-cash", name: "Cash", active: true },
    { appId: "a-old", name: "Mandiri", active: false },
  ],
  categories: [
    category("c-food", "Dining", ["kopi", "makan", "indomaret point"]),
    category("c-shop", "Groceries", ["indomaret"]),
    category("c-fuel", "Transport › Fuel", ["bensin"]),
    category("c-gaji", "Salary", ["gaji"], { type: "INCOME" }),
    category("c-trans", "Transport", [], { group: true }),
    category("c-tf", "Transfer out", ["kopi tf"], { type: "TRANSFER_OUT" }),
  ],
  learned: { warung: { category: "c-food", count: 4 } },
};

describe("readMessage: amount", () => {
  const amount = (text: string) => readMessage(text, context).amount;
  it("reads units, Rp and grouped numbers", () => {
    expect(amount("kopi 25rb")).toEqual({ kind: "one", value: 25_000 });
    expect(amount("kopi 25k")).toEqual({ kind: "one", value: 25_000 });
    expect(amount("laptop 1,5jt")).toEqual({ kind: "one", value: 1_500_000 });
    expect(amount("makan Rp 25.000")).toEqual({ kind: "one", value: 25_000 });
    expect(amount("makan 25.000,")).toEqual({ kind: "one", value: 25_000 });
    expect(amount("makan 25000")).toEqual({ kind: "one", value: 25_000 });
    expect(amount("gaji 5jt")).toEqual({ kind: "one", value: 5_000_000 });
  });
  it("ignores small bare numbers and lets two amounts be many", () => {
    expect(amount("makan 2 orang 50rb")).toEqual({ kind: "one", value: 50_000 });
    expect(amount("makan 50rb dan 30rb")).toEqual({ kind: "many", values: [50_000, 30_000] });
    expect(amount("makan bareng")).toEqual({ kind: "none" });
  });
  it("does not take a date for an amount", () => {
    expect(amount("makan 12/12 50rb")).toEqual({ kind: "one", value: 50_000 });
    expect(amount("makan 2026-12-10")).toEqual({ kind: "none" });
  });
});

describe("readMessage: date", () => {
  const date = (text: string) => readMessage(text, context);
  it("says today when no date is said", () => {
    expect(date("kopi 25rb")).toMatchObject({ date: { kind: "one", value: "2026-12-15" }, dateAssumed: true });
  });
  it("reads relative and written dates in both languages", () => {
    expect(date("kopi 25rb kemarin").date).toEqual({ kind: "one", value: "2026-12-14" });
    expect(date("coffee 25k yesterday").date).toEqual({ kind: "one", value: "2026-12-14" });
    expect(date("kopi 25rb kemarin lusa").date).toEqual({ kind: "one", value: "2026-12-13" });
    expect(date("kopi 25rb 3 hari lalu").date).toEqual({ kind: "one", value: "2026-12-12" });
    expect(date("coffee 25k 3 days ago").date).toEqual({ kind: "one", value: "2026-12-12" });
    expect(date("kopi 25rb tgl 10").date).toEqual({ kind: "one", value: "2026-12-10" });
    expect(date("kopi 25rb 10/12").date).toEqual({ kind: "one", value: "2026-12-10" });
    expect(date("kopi 25rb 10/12/2026").date).toEqual({ kind: "one", value: "2026-12-10" });
    expect(date("kopi 25rb 2026-12-09").date).toEqual({ kind: "one", value: "2026-12-09" });
    expect(date("kopi 25rb hari ini").dateAssumed).toBe(false);
  });
  it("a day still to come is last month's, and 31 Feb is nothing", () => {
    expect(date("kopi 25rb tgl 20").date).toEqual({ kind: "one", value: "2026-11-20" });
    expect(date("kopi 25rb 31/02").date).toMatchObject({ kind: "none" });
  });
  it("two different dates are many", () => {
    expect(date("kopi 25rb kemarin tgl 3").date).toMatchObject({ kind: "many" });
  });
});

describe("readMessage: account", () => {
  const account = (text: string) => readMessage(text, context).account;
  it("reads a full name, a word only one account has, and any case", () => {
    expect(account("kopi 25rb bca savings")).toEqual({ kind: "one", value: { appId: "a-bca", name: "BCA Savings" } });
    expect(account("kopi 25rb pakai credit")).toEqual({ kind: "one", value: { appId: "a-bcc", name: "BCA Credit" } });
    expect(account("kopi 25rb via CASH")).toEqual({ kind: "one", value: { appId: "a-cash", name: "Cash" } });
  });
  it("a word two accounts share is many, an inactive or unknown one is none", () => {
    expect(account("kopi 25rb bca")).toMatchObject({ kind: "many" });
    expect(account("kopi 25rb mandiri")).toEqual({ kind: "none" });
    expect(account("kopi 25rb")).toEqual({ kind: "none" });
  });
});

describe("readMessage: category", () => {
  const category = (text: string) => readMessage(text, context).category;
  it("reads a keyword, the name, the longest keyword and the learned words", () => {
    expect(category("kopi 25rb")).toEqual({ kind: "one", value: { appId: "c-food", name: "Dining" } });
    expect(category("bensin 50rb")).toEqual({ kind: "one", value: { appId: "c-fuel", name: "Transport › Fuel" } });
    expect(category("groceries 50rb")).toEqual({ kind: "one", value: { appId: "c-shop", name: "Groceries" } });
    expect(category("indomaret point 50rb")).toEqual({ kind: "one", value: { appId: "c-food", name: "Dining" } });
    expect(category("warung bu ani 20rb")).toEqual({ kind: "one", value: { appId: "c-food", name: "Dining" } });
    expect(category("gaji 5jt")).toEqual({ kind: "one", value: { appId: "c-gaji", name: "Salary" } });
  });
  it("never a group, a transfer or an unknown word", () => {
    expect(category("transport 50rb")).toEqual({ kind: "none" });
    expect(category("kopi tf 50rb")).toMatchObject({ kind: "one", value: { appId: "c-food" } });
    expect(category("sesuatu 50rb")).toEqual({ kind: "none" });
  });
  it("two categories with the same score are many", () => {
    const tied: ReaderContext = { ...context, categories: [category0("x", "Snacks", ["jajan"]), category0("y", "Treats", ["jajan"])] };
    expect(readMessage("jajan 5rb", tied).category).toMatchObject({ kind: "many" });
  });
});

function category0(appId: string, name: string, keywords: string[]) {
  return { appId, name, fullName: name, type: "EXPENSE", active: true, keywords, group: false };
}

describe("description", () => {
  it("keeps what is left of the message", () => {
    expect(readMessage("kopi susu 25rb via cash kemarin", context).description).toBe("kopi susu");
    expect(readMessage("Rp 50.000 bensin pakai bca savings", context).description).toBe("bensin");
  });
});

describe("decide", () => {
  it("saves a clear message as it is", () => {
    const reading = readMessage("kopi susu 25rb cash kemarin", context);
    expect(decide(reading)).toEqual({
      action: "save",
      amount: 25_000,
      date: "2026-12-14",
      account: { appId: "a-cash", name: "Cash" },
      category: { appId: "c-food", name: "Dining" },
      description: "kopi susu",
    });
  });
  it("names every gap and keeps the options short", () => {
    const decision = decide(readMessage("sesuatu bca", context));
    expect(decision.action).toBe("unclear");
    if (decision.action !== "unclear") return;
    expect(decision.gaps.map((g) => [g.field, g.reason])).toEqual([["amount", "none"], ["account", "many"], ["category", "none"]]);
    expect(decision.gaps[1]!.options).toEqual(["BCA Savings", "BCA Credit"]);
  });
  it("two amounts are not saved", () => {
    expect(decide(readMessage("kopi 50rb dan 30rb cash", context)).action).toBe("unclear");
  });
});

describe("brief", () => {
  it("is a few lines with only what is missing", () => {
    const message = "sesuatu 25rb bca";
    const reading = readMessage(message, context);
    const decision = decide(reading);
    if (decision.action !== "unclear") throw new Error("expected unclear");
    expect(brief(message, reading, decision.gaps)).toBe(
      "msg: sesuatu 25rb bca\nread: amount=25000\nneed: account: one of BCA Savings | BCA Credit; category: not found",
    );
  });
});

describe("routeMessage", () => {
  const route = (text: string) => routeMessage(text, context);
  it("a message with an amount is a transaction", () => {
    expect(route("bayar tagihan listrik 300rb cash")).toMatchObject({ kind: "transaction" });
  });
  it("questions go to a tool, with no model", () => {
    expect(route("saldo cash")).toEqual({ kind: "tool", tool: "get_balances", input: { account: "Cash" } });
    expect(route("saldo saya berapa")).toEqual({ kind: "tool", tool: "get_balances", input: {} });
    expect(route("pengeluaran makan bulan ini")).toEqual({ kind: "tool", tool: "get_spending", input: { category: "Dining" } });
    expect(route("sisa budget")).toEqual({ kind: "tool", tool: "get_budget_left", input: {} });
    expect(route("tagihan apa yang jatuh tempo")).toEqual({ kind: "tool", tool: "get_bills_due", input: {} });
    expect(route("what bills are due")).toEqual({ kind: "tool", tool: "get_bills_due", input: {} });
    expect(route("todo saya")).toEqual({ kind: "tool", tool: "get_todos", input: { scope: "mine" } });
    expect(route("semua tugas")).toEqual({ kind: "tool", tool: "get_todos", input: { scope: "all" } });
  });
  it("adds a to-do from its own words", () => {
    expect(route("todo: beli galon")).toEqual({ kind: "tool", tool: "add_todo", input: { title: "beli galon" } });
    expect(route("remind me to call mom")).toEqual({ kind: "tool", tool: "add_todo", input: { title: "call mom" } });
    expect(route("tugas saya apa")).toEqual({ kind: "tool", tool: "get_todos", input: { scope: "mine" } });
  });
  it("anything else is for a model", () => {
    expect(route("kenapa pengeluaran naik dibanding bulan lalu dan apa saranmu")).toMatchObject({ tool: "get_spending" });
    expect(route("ceritakan sesuatu")).toBeNull();
  });
});

describe("context", () => {
  it("a short line naming an account asks the last question about it", () => {
    expect(followUp("yang cash?", ["saldo", "kopi 25rb", "makasih"], context)).toEqual({ kind: "tool", tool: "get_balances", input: { account: "Cash" } });
    expect(followUp("cash", ["kopi 25rb"], context)).toBeNull();
    expect(followUp("makasi ya", ["saldo"], context)).toBeNull();
    expect(followUp("cash 20rb", ["saldo"], context)).toBeNull();
  });
  it("knows a question that wants a reason or a comparison", () => {
    expect(wantsMore("kenapa pengeluaran bulan ini bengkak")).toBe(true);
    expect(wantsMore("bandingkan pengeluaran makan dan belanja")).toBe(true);
    expect(wantsMore("pengeluaran bulan ini")).toBe(false);
  });
});

describe("whose account", () => {
  const two = [{ appId: "cs", name: "Cash Suami", active: true }, { appId: "ci", name: "Cash Istri", active: true }];
  const of = (text: string, person?: string) => routeMessage(text, { ...context, person, accounts: two });
  const account = (person?: string) => {
    const route = of("kopi 25rb cash", person);
    return route?.kind === "transaction" ? route.reading.account : null;
  };
  it("takes the writer's own for a new entry when only that tells two accounts apart", () => {
    expect(account("Istri")).toEqual({ kind: "one", value: { appId: "ci", name: "Cash Istri" } });
    expect(account("Bersama")?.kind).toBe("many");
    expect(account()?.kind).toBe("many");
  });
  it("keeps both for a question or a sum", () => {
    for (const text of ["cash istri sama cash suami digabung jadi berapa", "saldo cash"]) {
      expect(of(text, "Suami")).toMatchObject({ tool: "get_balances", input: { accounts: ["Cash Suami", "Cash Istri"] } });
    }
  });
});

describe("gaps found in real chats", () => {
  const route = (text: string) => routeMessage(text, context);
  it("reads an amount in words", () => {
    expect(readMessage("dua puluh ribu bensin", context).amount).toEqual({ kind: "one", value: 20_000 });
  });
  it("routes account spending, a sum of accounts, a list and a typo", () => {
    expect(route("pemakaian cash bulan ini")).toEqual({ kind: "tool", tool: "get_spending", input: { accounts: ["Cash"] } });
    expect(route("cash jadi berapa")).toEqual({ kind: "tool", tool: "get_balances", input: { account: "Cash" } });
    expect(route("lihat transportasi ada apa aja")).toEqual({ kind: "tool", tool: "recent_transactions", input: { category: "Transport" } });
    expect(route("aldo cash")).toEqual({ kind: "tool", tool: "get_balances", input: { account: "Cash" } });
  });
});
