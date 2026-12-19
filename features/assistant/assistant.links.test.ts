import { describe, expect, it } from "vitest";
import { savedChanges, type BotReply } from "./assistant.draft";
import { isLinking, isUnlink, linkNames, nameInText, readLabel, readLinkTarget, readPayment, splitPay, type LinkBill, type LinkContext } from "./assistant.links";

const named = (name: string) => ({ appId: name.toLowerCase().replace(/\W+/g, "-"), name });
const bill = (name: string, amount: number, over: Partial<LinkBill> = {}): LinkBill => ({ ...named(name), amount, variable: false, settled: false, category: named("Bills"), account: named("CIMB"), debt: null, ...over });
const links: LinkContext = {
  bills: [bill("Parkee", 200_000), bill("Netflix", 65_000, { settled: true }), bill("Listrik Pamutih", 150_000, { variable: true }), bill("BCA Monthly fee", 15_000), bill("BRI Monthly fee", 12_000), bill("PSB N21/7", 3_000_000, { debt: named("BTN") })],
  debts: [{ ...named("BTN"), category: named("Loan Expense") }, { ...named("Om Boy"), category: named("Loan Income") }],
  labels: [named("Jajan Adek"), named("Renovasi Belakang"), named("ANC & Maternity")],
  accountWords: ["bca", "bri", "cimb", "cash"],
};
const pays = (message: string, amount: number | null = null) => {
  const found = readPayment(message, amount, links);
  return found ? (found.kind === "bill" ? [found.bill.name, found.sure] : [found.debt.name]) : null;
};

describe("paying a bill from the chat", () => {
  it.each(["pay Parkee", "payParkee", "bayar parkee", "bayarparkee", "udah bayar parkee", "Pay parkee dong"])("%s: the bill at its own amount", (message) => {
    expect(pays(message)).toEqual(["Parkee", true]);
  });
  it("takes the amount that was typed", () => expect(pays("bayar parkee 210rb", 210_000)).toEqual(["Parkee", true]));
  it("asks the amount of a bill that varies or is already paid", () => {
    expect(pays("bayar listrik pamutih")).toEqual(["Listrik Pamutih", false]);
    expect(pays("bayar netflix")).toEqual(["Netflix", false]);
  });
  it("asks when only a word of the name was written", () => expect(pays("bayar listrik")).toEqual(["Listrik Pamutih", false]));
  it("leaves another purchase alone", () => {
    // a word of the name with another amount, and a paid bill with another amount
    expect(pays("bayar listrik 50rb", 50_000)).toBeNull();
    expect(pays("bayar netflix 10rb", 10_000)).toBeNull();
    // no paying word: parking at Parkee is not the monthly bill
    expect(pays("parkee 5rb", 5_000)).toBeNull();
  });
  it.each(["udah bayar parkee belum", "kapan bayar parkee", "bayar parkee?", "ingatkan bayar parkee", "todo: pay parkee", "jangan bayar parkee"])("%s is not a payment", (message) => {
    expect(pays(message)).toBeNull();
  });
  it("does not take an account or a shared word for a bill", () => {
    expect(pays("bayar bca")).toBeNull();
    expect(pays("bayar monthly fee")).toBeNull();
  });
  it("splits the paying word only from a name it knows", () => {
    expect(splitPay("paypal 20rb", ["Parkee"])).toBe("paypal 20rb");
    expect(splitPay("payParkee", ["Parkee"])).toBe("pay Parkee");
  });
});

describe("paying a debt from the chat", () => {
  it("links the debt named beside a word for it", () => {
    expect(pays("bayar cicilan btn 3jt", 3_000_000)).toEqual(["BTN"]);
    expect(pays("om boy bayar hutang 500rb", 500_000)).toEqual(["Om Boy"]);
  });
  it("needs both the word and the name", () => {
    expect(pays("bayar hutang 500rb", 500_000)).toBeNull();
    expect(pays("makan sama om boy 50rb", 50_000)).toBeNull();
  });
});

describe("labels", () => {
  it("finds a label by its mark and takes it out of the text", () => {
    expect(readLabel("es krim 10rb #jajan adek", links.labels)).toEqual({ label: links.labels[0], rest: "es krim 10rb" });
    expect(readLabel("semen 200rb #renovasi cash", links.labels)).toEqual({ label: links.labels[1], rest: "semen 200rb cash" });
    expect(readLabel("usg 300rb label anc maternity", links.labels)?.label.name).toBe("ANC & Maternity");
    expect(readLabel("cat 50rb #RenovasiBelakang", links.labels)?.label.name).toBe("Renovasi Belakang");
  });
  it("ignores the words without the mark, and a mark it does not know", () => {
    expect(readLabel("jajan adek 10rb", links.labels)).toBeNull();
    expect(readLabel("kopi 10rb #liburan", links.labels)).toBeNull();
  });
});

describe("a label written by its name", () => {
  it("is found without the mark, only by its whole name", () => {
    expect(nameInText("es krim 10rb jajan adek", links.labels)).toEqual(links.labels[0]);
    expect(nameInText("jajan 10rb", links.labels)).toBeNull();
    expect(nameInText("renovasi 10rb", links.labels)).toBeNull();
  });
});

describe("linking a saved entry", () => {
  it("a saved reply shows the links as they are now", () => {
    const linked = (names: string): BotReply => ({ kind: "linked", appId: "t1", names });
    expect(savedChanges([linked("Parkee"), linked("Parkee, Jajan Adek")]).get("t1")?.links).toBe("Parkee, Jajan Adek");
    expect(savedChanges([linked("Parkee"), linked("")]).get("t1")?.links).toBe("");
  });
  it("knows the line", () => {
    for (const line of ["link ke parkee", "hubungkan kopi ke #renovasi", "unlink", "lepas linknya"]) expect(isLinking(line)).toBe(true);
    for (const line of ["linkaja 20rb", "lepas sepatu 20rb", "hapus kopi"]) expect(isLinking(line)).toBe(false);
    expect(isUnlink("link ke parkee")).toBe(false);
  });
  it("reads what to link and which entry", () => {
    expect(readLinkTarget("link ke parkee", links)).toEqual({ links: { bill: named("Parkee") }, item: "" });
    expect(readLinkTarget("link kopi to renovasi", links)).toEqual({ links: { label: links.labels[1] }, item: "kopi" });
    expect(readLinkTarget("hubungkan ke btn", links)?.links.debt?.name).toBe("BTN");
    expect(readLinkTarget("link ke sesuatu", links)).toBeNull();
  });
  it("a bill that pays a loan links both", () => expect(linkNames(readLinkTarget("link ke PSB N21/7", links)!.links)).toBe("PSB N21/7, BTN"));
});
