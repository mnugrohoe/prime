import { describe, expect, it } from "vitest";
import { answerAsk, draftFrom, nextGap, shareAnswer, undoneIds, withChoice, type DraftField } from "./assistant.draft";
import { splitItems } from "./assistant.items";
import { decide, readMessage, routeAll, routeMessage, type ReaderContext } from "./assistant.reader";

// How people really type (owner 2026-12-15, from his own chat): run-together words, units with a space, the
// answer to "which account?" typed as a bare name, two items in one message, missing fields, odd structure.
// What the dictionary does not read yet is a `GAP` case written as `it.fails`: when one is fixed the case
// turns red until it is made a normal `it`.

const category = (appId: string, name: string, keywords: string[] = [], over: Partial<ReaderContext["categories"][number]> = {}) => ({
  appId, name, fullName: name, type: "EXPENSE", active: true, keywords, group: false, ...over,
});

const context: ReaderContext = {
  today: new Date("2026-12-15T00:00:00Z"),
  accounts: [
    { appId: "a-mcc", name: "Mandiri CC", active: true },
    { appId: "a-bcc", name: "BCA CC", active: true },
    { appId: "a-bsv", name: "BCA Savings", active: true },
    { appId: "a-ci", name: "Cash Istri", active: true },
    { appId: "a-cs", name: "Cash Suami", active: true },
    { appId: "a-old", name: "Jenius", active: false },
  ],
  categories: [
    category("c-food", "Dining", ["kopi", "makan", "martabak", "sempol"]),
    category("c-shop", "Groceries", ["indomaret", "alfamart", "susu"]),
    category("c-fuel", "Fuel", ["bensin"]),
    category("c-gaji", "Salary", ["gaji"], { type: "INCOME" }),
  ],
  learned: {},
};

const read = (text: string) => readMessage(text, context);
const route = (text: string) => routeMessage(text, context);

describe("amount written the way people write it", () => {
  const amount = (text: string) => read(text).amount;
  it.each([
    ["kopi 25rb", 25_000],
    ["25rb kopi", 25_000],
    ["kopi 25 rb", 25_000],
    ["kopi 25ribu", 25_000],
    ["KOPI 25RB CASH", 25_000],
    ["kopi Rp25.000", 25_000],
    ["kopi rp. 25.000", 25_000],
    ["kopi 25000 cash", 25_000],
    ["kopi 25rb!!", 25_000],
    ["kopi ☕ 25rb", 25_000],
    ["kopi 1,5jt", 1_500_000],
    ["kopi 1.5jt", 1_500_000],
    ["kopi 1jt", 1_000_000],
  ])("%s", (text, value) => {
    expect(amount(text)).toEqual({ kind: "one", value });
  });
  it("a number glued to the word before it, with a unit (kopi25rb)", () => {
    expect(amount("kopi25rb")).toEqual({ kind: "one", value: 25_000 });
    expect(amount("kopi25rb cash")).toEqual({ kind: "one", value: 25_000 });
  });
  it("decimals after thousands, in both styles", () => {
    expect(amount("belanja Rp 1.250.000,50")).toEqual({ kind: "one", value: 1_250_000.5 });
    expect(amount("belanja Rp 1,250,000.50")).toEqual({ kind: "one", value: 1_250_000.5 });
  });
  it("a million and thousands written together (1jt500rb)", () => {
    expect(amount("servis 1jt500rb")).toEqual({ kind: "one", value: 1_500_000 });
    // spaced out too (owner 2026-12-17); two items have a word between
    expect(amount("servis 1jt 500rb")).toEqual({ kind: "one", value: 1_500_000 });
    expect(amount("servis 1jt 50rb")).toEqual({ kind: "one", value: 1_050_000 });
    expect(amount("servis 1jt oli 500rb")).toEqual({ kind: "many", values: [1_000_000, 500_000] });
    expect(amount("beli 1jt 2 orang")).toEqual({ kind: "one", value: 1_000_000 });
  });
  it("a size, a weight or a glued digit is never an amount (from the owner's own chat: 1lt)", () => {
    expect(amount("beli kopi fore 1lt 85rb")).toEqual({ kind: "one", value: 85_000 });
    expect(amount("beras 2kg 30rb")).toEqual({ kind: "one", value: 30_000 });
    expect(amount("air 500ml")).toEqual({ kind: "none" });
    expect(amount("bca2")).toEqual({ kind: "none" });
  });
  it("two amounts are many, never a guess", () => {
    expect(amount("kopi 25rb dan roti 10rb")).toEqual({ kind: "many", values: [25_000, 10_000] });
  });
  it("a count is not an amount", () => {
    expect(amount("makan 3 orang 90rb")).toEqual({ kind: "one", value: 90_000 });
    expect(amount("kopi 2 gelas")).toEqual({ kind: "none" });
  });
});

describe("the answer to 'which account?' typed as a bare name", () => {
  const account = (text: string) => read(text).account;
  it("a full name is one account", () => {
    expect(account("mandiri cc")).toEqual({ kind: "one", value: { appId: "a-mcc", name: "Mandiri CC" } });
    expect(account("Mandiri-CC")).toMatchObject({ kind: "one" });
    expect(account("pake bca savings")).toMatchObject({ kind: "one", value: { appId: "a-bsv" } });
  });
  it("a word two accounts share is many, so the bot can ask which", () => {
    expect(account("cc")).toMatchObject({ kind: "many" });
    expect(account("bca")).toMatchObject({ kind: "many" });
    expect(account("cash")).toMatchObject({ kind: "many" });
  });
  it("one telling word is enough", () => {
    expect(account("istri")).toMatchObject({ kind: "one", value: { appId: "a-ci" } });
    expect(account("cash suami")).toMatchObject({ kind: "one", value: { appId: "a-cs" } });
    expect(account("savings")).toMatchObject({ kind: "one", value: { appId: "a-bsv" } });
  });
  it("an inactive account is never picked", () => {
    expect(account("jenius")).toEqual({ kind: "none" });
  });
  it("a bare answer is not a transaction, so the router must hand it to the pending question", () => {
    // today a lone account name has no amount, so it routes to nothing: the member's typed answer is lost
    expect(route("mandiri cc")).toBeNull();
  });
});

describe("missing fields are named, never guessed", () => {
  const gaps = (text: string) => {
    const d = decide(read(text));
    return d.action === "unclear" ? d.gaps.map((g) => `${g.field}:${g.reason}`) : [];
  };
  it("no account", () => expect(gaps("kopi 25rb")).toEqual(["account:none"]));
  it("no category", () => expect(gaps("25rb cash istri")).toEqual(["category:none"]));
  it("no account and no category", () => expect(gaps("25rb")).toEqual(["account:none", "category:none"]));
  it("an ambiguous account", () => expect(gaps("kopi 25rb cc")).toEqual(["account:many"]));
  it("two amounts", () => expect(gaps("kopi 25rb 30rb cash istri")).toEqual(["amount:many"]));
  it("two dates", () => expect(gaps("kopi 25rb cash istri kemarin dan 3 hari lalu")).toEqual(["date:many"]));
  it("an impossible date", () => expect(gaps("kopi 25rb cash istri 31/02")).toEqual(["date:none"]));
  it("two categories", () => expect(gaps("kopi dan bensin 50rb cash istri")).toEqual(["category:many"]));
  it("a complete message saves", () => {
    expect(decide(read("jajan martabak 25rb cash istri"))).toMatchObject({ action: "save", amount: 25_000, account: { name: "Cash Istri" }, category: { name: "Dining" } });
  });
});

describe("dates people say", () => {
  const day = (text: string) => read(text).date;
  it.each([
    ["kopi 25rb kemarin", "2026-12-14"],
    ["kopi 25rb kemarin lusa", "2026-12-13"],
    ["kopi 25rb 3 hari lalu", "2026-12-12"],
    ["kopi 25rb tgl 3", "2026-12-03"],
    ["kopi 25rb tgl 20", "2026-11-20"],
    ["kopi 25rb 10/12", "2026-12-10"],
    ["kopi 25rb 10/12/2026", "2026-12-10"],
    ["kopi 25rb tadi pagi", "2026-12-15"],
  ])("%s", (text, value) => {
    expect(day(text)).toEqual({ kind: "one", value });
  });
  it.each([
    ["kopi 25rb kmrn", "2026-12-14"],
    ["kopi 25rb kemaren", "2026-12-14"],
    ["kopi 25rb semalam", "2026-12-14"],
    ["kopi 25rb 3 hr lalu", "2026-12-12"],
    ["kopi 25rb 12 des", "2026-12-12"],
    ["kopi 25rb 3 desember 2025", "2025-12-03"],
    ["kopi 25rb des 12", "2026-12-12"],
    ["kopi 25rb 3 mei", "2026-05-03"],
    ["kopi 25rb 20 des", "2025-12-20"],
    ["kopi 25rb senin", "2026-12-14"],
    ["kopi 25rb hari selasa", "2026-12-15"],
    ["kopi 25rb senin lalu", "2026-12-14"],
    ["kopi 25rb last friday", "2026-12-11"],
    ["kopi 25rb hari minggu", "2026-12-13"],
  ])("%s", (text, value) => {
    expect(day(text)).toEqual({ kind: "one", value });
    expect(read(text).dateAssumed).toBe(false);
  });
  it("a week is not a day: the date stays open so the bot asks", () => {
    expect(day("kopi 25rb minggu lalu")).toEqual({ kind: "none" });
    expect(day("kopi 25rb last week")).toEqual({ kind: "none" });
    // "this week" and a word that merely contains a month do not become a date
    expect(read("kopi 25rb minggu ini").dateAssumed).toBe(true);
    expect(read("martabak 25rb").dateAssumed).toBe(true);
    expect(read("mei 25rb").dateAssumed).toBe(true);
  });
  it("the saved line still shows today for a date word it does not know", () => {
    // not read, so today is assumed; the saved reply names the date and has Undo
    expect(read("kopi 25rb besok lusa").dateAssumed).toBe(true);
  });
});

describe("two items in one message", () => {
  it("is read as many amounts today, so the bot can only ask", () => {
    const r = read("indomaret 20rb, sempol 10rb, susu jahe 25rb pake cash istri");
    expect(r.amount).toMatchObject({ kind: "many" });
    expect(r.account).toMatchObject({ kind: "one", value: { name: "Cash Istri" } });
  });
  it("a list is cut into one item each, sharing the account and the day said once", () => {
    const items = splitItems("indomaret 20rb, sempol 10rb, susu jahe 25rb pake cash istri", context);
    expect(items?.map((i) => [i.amount, i.description])).toEqual([[20_000, "indomaret"], [10_000, "sempol"], [25_000, "susu jahe"]]);
    expect(items?.every((i) => i.account?.name === "Cash Istri")).toBe(true);
    // a day said once is shared; one item can say its own
    const days = splitItems("kopi 10rb, roti 5rb kemarin cash istri", context);
    expect(days?.map((i) => i.date)).toEqual(["2026-12-14", "2026-12-14"]);
  });
  it("an item's own account wins over the shared one, and a gap stays a gap", () => {
    const items = splitItems("kopi 10rb cash istri, bensin 50rb bca savings", context);
    expect(items?.map((i) => i.account?.name)).toEqual(["Cash Istri", "BCA Savings"]);
    expect(splitItems("kopi 10rb, roti 5rb", context)?.map((i) => i.account)).toEqual([null, null]);
  });
  it("decimals, one amount and ambiguous counts are not lists", () => {
    expect(splitItems("kopi 1,5jt cash istri", context)).toBeNull();
    expect(splitItems("kopi 25rb cash istri", context)).toBeNull();
    // two amounts in one piece is not two items
    expect(splitItems("kopi 25rb 30rb cash istri", context)).toBeNull();
  });
});

describe("odd structure", () => {
  it("extra spaces, new lines and capitals do not matter", () => {
    expect(decide(read("  KOPI   25rb \n cash   istri  "))).toMatchObject({ action: "save", amount: 25_000 });
  });
  it("a word that only contains a keyword is not that keyword (ngopi is not kopi)", () => {
    expect(read("ngopi 25rb cash istri").category).toEqual({ kind: "none" });
  });
  it("empty input and a lone item go to nothing; small talk is its own route", () => {
    for (const text of ["?", "kopi", "   "]) expect(route(text)).toBeNull();
    for (const text of ["halo", "terima kasih", "ok"]) expect(route(text)).toMatchObject({ kind: "smalltalk" });
  });
  it("only an amount is a transaction with two gaps", () => {
    expect(route("25rb")).toMatchObject({ kind: "transaction" });
  });
});

describe("questions", () => {
  it.each([
    ["saldo", "get_balances"],
    ["berapa saldo?", "get_balances"],
    ["what is my balance", "get_balances"],
    ["sisa budget bulan ini", "get_budget_left"],
    ["tagihan minggu ini", "get_bills_due"],
    ["pengeluaran bulan ini", "get_spending"],
    ["todo saya", "get_todos"],
    ["tugas apa hari ini", "get_todos"],
  ])("%s", (text, tool) => {
    expect(route(text)).toMatchObject({ kind: "tool", tool });
  });
  it("a balance of one account carries the account", () => {
    expect(route("saldo mandiri cc")).toMatchObject({ tool: "get_balances", input: { account: "Mandiri CC" } });
  });
  it("a to-do is added from natural phrases", () => {
    expect(route("todo: beli galon")).toMatchObject({ tool: "add_todo", input: { title: "beli galon" } });
    expect(route("ingatkan saya bayar listrik")).toMatchObject({ tool: "add_todo", input: { title: "bayar listrik" } });
    expect(route("remind me to pay rent")).toMatchObject({ tool: "add_todo", input: { title: "pay rent" } });
  });
  it("English: how much did I spend", () => {
    expect(route("how much did I spend this month")).toMatchObject({ tool: "get_spending" });
    expect(route("tagihan minggu ini")).toMatchObject({ tool: "get_bills_due" });
  });
  it("two questions in one message are both answered, in the order asked", () => {
    const tools = (text: string) => routeAll(text, context).map((r) => (r.kind === "tool" ? r.tool : r.kind));
    expect(tools("saldo dan tagihan")).toEqual(["get_balances", "get_bills_due"]);
    expect(tools("tagihan sama saldo")).toEqual(["get_bills_due", "get_balances"]);
    expect(tools("saldo, sisa budget dan todo saya")).toEqual(["get_balances", "get_budget_left", "get_todos"]);
    // one question stays one, and an amount makes it a transaction whatever else is said
    expect(tools("saldo")).toEqual(["get_balances"]);
    expect(tools("kopi 25rb saldo")).toEqual(["transaction"]);
  });
  it("a balance of two accounts that share a word shows exactly those two", () => {
    expect(route("saldo cc")).toMatchObject({ tool: "get_balances", input: { accounts: ["Mandiri CC", "BCA CC"] } });
    expect(route("saldo bca")).toMatchObject({ tool: "get_balances", input: { accounts: ["BCA CC", "BCA Savings"] } });
  });
});

describe("waiting for an answer: the draft fills one gap at a time", () => {
  const cash = { appId: "a-ci", name: "Cash Istri" };
  const dining = { appId: "c-food", name: "Dining" };
  it("asks the account first, then the category, then saves", () => {
    let draft = draftFrom(read("25rb"));
    expect(nextGap(draft)).toBe("account");
    draft = withChoice(draft, "account", cash);
    expect(nextGap(draft)).toBe("category");
    draft = withChoice(draft, "category", dining);
    expect(nextGap(draft)).toBeNull();
    expect(draft).toMatchObject({ amount: 25_000, account: cash, category: dining });
  });
  it("keeps what was read while it waits", () => {
    const draft = draftFrom(read("kopi 25rb kemarin"));
    expect(nextGap(draft)).toBe("account");
    expect(draft).toMatchObject({ amount: 25_000, date: "2026-12-14", category: dining });
  });
  it("a second account or amount in the text leaves the field open instead of guessing", () => {
    expect(nextGap(draftFrom(read("kopi 25rb 30rb cash istri")))).toBe("amount");
    expect(draftFrom(read("kopi 25rb cc")).account).toBeNull();
  });
});

describe("a typed answer to the question the bot is waiting on", () => {
  const waiting = (message: string) => {
    const draft = draftFrom(read(message));
    return { field: nextGap(draft) as DraftField, draft };
  };
  const answer = (pending: ReturnType<typeof waiting>, text: string) => answerAsk(pending, read(text), route(text));

  it("the owner's real chat: kopi, then the account typed, saves", () => {
    const pending = waiting("beli kopi fore 1lt 85rb");
    expect(pending.field).toBe("account");
    const result = answer(pending, "mandiri cc");
    expect(result).toMatchObject({ kind: "fill", draft: { amount: 85_000, account: { name: "Mandiri CC" }, category: { name: "Dining" } } });
    expect(result?.kind === "fill" && nextGap(result.draft)).toBeNull();
  });
  it("a name two accounts share asks again with just those", () => {
    const result = answer(waiting("kopi 25rb"), "cc");
    expect(result).toMatchObject({ kind: "again", field: "account" });
    expect(result?.kind === "again" && result.options.map((o) => o.name)).toEqual(["Mandiri CC", "BCA CC"]);
    // and answering that with more words settles it
    expect(answer(waiting("kopi 25rb"), "bca cc")).toMatchObject({ kind: "fill", draft: { account: { name: "BCA CC" } } });
  });
  it("a category typed as the answer", () => {
    expect(answer(waiting("25rb cash istri"), "makan")).toMatchObject({ kind: "fill", draft: { category: { name: "Dining" } } });
  });
  it("an amount or a day typed as the answer", () => {
    expect(answer({ field: "amount", draft: { ...draftFrom(read("kopi cash istri")), amount: null } }, "25rb")).toMatchObject({ kind: "fill", draft: { amount: 25_000 } });
    expect(answer({ field: "date", draft: { ...draftFrom(read("kopi 25rb cash istri")), date: null } }, "kemarin")).toMatchObject({ kind: "fill", draft: { date: "2026-12-14" } });
    // no day said is not an answer: today is only assumed
    expect(answer({ field: "date", draft: { ...draftFrom(read("kopi 25rb cash istri")), date: null } }, "makan")).toBeNull();
  });
  it("one reply can fill another missing gap too", () => {
    const result = answer(waiting("25rb"), "makan pake cash istri");
    expect(result).toMatchObject({ kind: "fill", draft: { account: { name: "Cash Istri" }, category: { name: "Dining" } } });
  });
  it("a question, a to-do, a new amount or small talk is a new message, never an answer", () => {
    const pending = waiting("kopi 25rb");
    expect(answer(pending, "saldo")).toBeNull();
    expect(answer(pending, "todo: beli galon")).toBeNull();
    expect(answer(pending, "bensin 50rb cash istri")).toBeNull();
    expect(answer(pending, "halo")).toBeNull();
    expect(answer(pending, "batal")).toBeNull();
  });
});

describe("a list waiting for an answer", () => {
  it("an account answered once fills every item still waiting for it; a category stays each item's own", () => {
    const items = splitItems("kopi 10rb, roti 5rb", context)!;
    const [first, ...rest] = items;
    const answered = { ...first!, account: { appId: "a-cie", name: "Cash Istri" } };
    expect(shareAnswer("account", answered, rest).map((i) => i.account?.name)).toEqual(["Cash Istri"]);
    expect(shareAnswer("category", answered, rest)).toEqual(rest);
  });
  it("one Undo of a list counts each transaction as undone", () => {
    expect([...undoneIds([{ kind: "undone", appId: "t1", appIds: ["t1", "t2"] }])].sort()).toEqual(["t1", "t2"]);
  });
});
