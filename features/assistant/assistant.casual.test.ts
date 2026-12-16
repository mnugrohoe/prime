import { describe, expect, it } from "vitest";
import { followUp, groupNamed, optionNamed, readMessage, routeMessage, unnamedTopic, type ReaderContext } from "./assistant.reader";
import { readTransfer } from "./assistant.transfer";

// How people really type (a run of phrasings, 2026-12-16): the ones that once saved something wrong.

const account = (name: string) => ({ appId: name, name, active: true });
const category = (name: string, keywords: string[], type = "EXPENSE") => ({ appId: name, name, fullName: name, type, active: true, keywords, group: false });
const context: ReaderContext = {
  today: new Date("2026-12-16T00:00:00Z"),
  person: "Suami",
  accounts: ["CIMB", "Mandiri CC", "BCA CC", "Cash Suami", "Cash Istri", "Gopay"].map(account),
  categories: [category("Dining", ["kopi", "makan"]), category("Fuel", ["bensin"])],
  learned: {},
};
const read = (text: string) => readMessage(text, context);
const transfer = (text: string) => {
  const draft = readTransfer(text, context)?.draft;
  return draft ? `${draft.account?.name} > ${draft.transfer?.to?.name}` : null;
};

describe("casual typing: dates", () => {
  it("never takes a past day for today", () => {
    expect(read("makan 30rb 2 hari yg lalu").date).toEqual({ kind: "one", value: "2026-12-14" });
    expect(read("makan 30rb semalem").date).toEqual({ kind: "one", value: "2026-12-15" });
    expect(read("makan 30rb senin kemaren").date).toEqual({ kind: "one", value: "2026-12-14" });
    expect(read("makan 30rb td pagi").description).toBe("makan");
    expect(read("makan 30rb tadi malam")).toMatchObject({ date: { kind: "one", value: "2026-12-15" }, description: "makan" });
  });
});

describe("casual typing: money and accounts", () => {
  it("reads slang amounts and other words for cash and card", () => {
    for (const [text, value] of [["kopi goceng", 5000], ["kopi ceban", 10_000], ["kopi 25rebu", 25_000]] as const) {
      expect(read(text).amount).toEqual({ kind: "one", value });
    }
    expect(read("parkir 2rb tunai").account).toMatchObject({ kind: "many" });
    expect(read("bensin 50rb kartu kredit bca").account).toMatchObject({ kind: "one", value: { name: "BCA CC" } });
  });
});

describe("a mistyped word", () => {
  it("offers what was meant and leaves the slot open", () => {
    expect(read("kpoi 25rb csh")).toMatchObject({ category: { kind: "none" }, guess: { category: { name: "Dining" } } });
    expect(read("bensin 25rb gopey")).toMatchObject({ account: { kind: "none" }, guess: { account: { name: "Gopay" } } });
    expect(read("sempol 10rb cimb").guess).toBeUndefined();
  });
});

describe("a forgotten category", () => {
  const groups: ReaderContext = {
    ...context,
    categories: [
      { appId: "g", name: "Transportation", fullName: "Transportation", type: "EXPENSE", active: true, keywords: [], group: true },
      { appId: "r", name: "Ride-hailing & Transit", fullName: "Transportation › Ride-hailing & Transit", type: "EXPENSE", active: true, keywords: ["grab"], group: false },
      { appId: "p", name: "Parking & Toll", fullName: "Transportation › Parking & Toll", type: "EXPENSE", active: true, keywords: [], group: false },
    ],
  };
  it("lists a group's categories and takes a part of a name as the answer", () => {
    expect(groupNamed("lihat transportasi ada apa aja", groups)?.children.map((c) => c.appId)).toEqual(["r", "p"]);
    expect(optionNamed("ride hailing", groupNamed("transport", groups)!.children)?.appId).toBe("r");
    expect(optionNamed("transportasi", groupNamed("transport", groups)!.children)).toBeNull();
  });
});

describe("a question about one category or a group", () => {
  const groups: ReaderContext = { ...context, categories: [...context.categories, { appId: "g", name: "Transportation", fullName: "Transportation", type: "EXPENSE", active: true, keywords: [], group: true }, { appId: "r", name: "Ride-hailing", fullName: "Transportation › Ride-hailing", type: "EXPENSE", active: true, keywords: ["grab"], group: false }] };
  it("asks for that one only", () => {
    expect(routeMessage("sisa budget makan", groups)).toMatchObject({ tool: "get_budget_left", input: { category: "Dining" } });
    expect(routeMessage("sisa budget transport", groups)).toMatchObject({ tool: "get_budget_left", input: { category: "Transportation" } });
    expect(routeMessage("pengeluaran transportasi", groups)).toMatchObject({ tool: "get_spending", input: { category: "Transportation" } });
    expect(followUp("kalo makan?", ["sisa budget transport"], groups)).toMatchObject({ tool: "get_budget_left", input: { category: "Dining" } });
    expect(routeMessage("sisa budget", groups)).toEqual({ kind: "tool", tool: "get_budget_left", input: {} });
  });
});

describe("a question about something no category is called", () => {
  it("goes to the model first", () => {
    for (const text of ["sisa dana fashion", "sisa budget fashion", "pengeluaran fashion bulan ini"]) expect(unnamedTopic(text, routeMessage(text, context)!)).toBe(true);
    for (const text of ["sisa budget", "sisa budget makan", "pengeluaran bulan lalu"]) expect(unnamedTopic(text, routeMessage(text, context)!)).toBe(false);
  });
});

describe("periods", () => {
  it("asks about the span that was said, and a follow-up keeps the question", () => {
    expect(routeMessage("pengeluaran bulan lalu", context)).toMatchObject({ tool: "get_spending", input: { from: "2026-11-01", to: "2026-11-30" } });
    expect(followUp("kalo bulan lalu?", ["pengeluaran bulan ini", "makasih"], context)).toMatchObject({ tool: "get_spending", input: { from: "2026-11-01" } });
    expect(followUp("makan aja", ["pengeluaran bulan lalu"], context)).toMatchObject({ tool: "get_spending", input: { category: "Dining", from: "2026-11-01" } });
  });
});

describe("small talk", () => {
  it("is understood without a model, only when it is the whole line", () => {
    for (const [text, topic] of [["halo", "hello"], ["makasi ya", "thanks"], ["ok makasih", "thanks"], ["bisa apa aja?", "help"]] as const) {
      expect(routeMessage(text, context)).toEqual({ kind: "smalltalk", topic });
    }
    expect(routeMessage("makasih, saldo", context)?.kind).toBe("tool");
  });
});

describe("casual typing: a small number", () => {
  it("is asked, never taken as typed and never dropped", () => {
    for (const text of ["kopi 50 cash", "kopi Rp 500 gopay"]) expect(read(text)).toMatchObject({ amount: { kind: "none" }, description: "kopi" });
    expect(read("kopi 50 cash").small).toBe(50);
    expect(routeMessage("kopi 50 cash", context)?.kind).toBe("transaction");
  });
  it("leaves counts and days alone", () => {
    for (const text of ["makan 10 orang", "bensin 5 liter", "kopi 2 gelas", "kopi tgl 12"]) expect(read(text).small).toBeUndefined();
  });
});

describe("casual typing: not an ordinary expense", () => {
  it("does not file a refund as one", () => {
    expect(read("refund kopi 25rb cash").category).toEqual({ kind: "none" });
  });
  it("does not start an entry from a correction", () => {
    for (const text of ["salah, harusnya 30rb", "ga jadi beli kopi 25rb", "batal kopi 25rb"]) expect(routeMessage(text, context)).toBeNull();
  });
  it("still reads changing a part of something as a purchase", () => {
    for (const text of ["ganti oli 350rb cimb", "ganti ban 500rb cimb"]) expect(routeMessage(text, context)?.kind).toBe("transaction");
  });
  it("reads money that only moves as a transfer", () => {
    expect(transfer("bayar cc mandiri 1jt dari cimb")).toBe("CIMB > Mandiri CC");
    expect(transfer("bayar kartu kredit bca 500rb dari cimb")).toBe("CIMB > BCA CC");
    expect(transfer("isi gopay 50rb dari cimb")).toBe("CIMB > Gopay");
    expect(transfer("tarik tunai 500rb cimb")).toBe("CIMB > Cash Suami");
    expect(transfer("isi saldo gopay 50rb dari cimb")).toBe("CIMB > Gopay");
    expect(transfer("top up saldo gopay 50rb dari cimb")).toBe("CIMB > Gopay");
    expect(transfer("isi ulang gopay 50rb dari cimb")).toBe("CIMB > Gopay");
  });
  it("is not a transfer because an account is mentioned after someone or something else", () => {
    for (const text of ["tf ke ibu 500rb cimb", "isi bensin cimb 50rb", "isi bensin 50rb pake gopay"]) expect(transfer(text)).toBeNull();
  });
});
