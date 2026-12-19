import { describe, expect, it } from "vitest";
import { recall, recallLinks, type LinkedRow } from "./assistant.history";

const row = (description: string, categoryAppId: string, accountAppId: string, day: number) => ({ description, categoryAppId, accountAppId, date: new Date(Date.UTC(2026, 11, day)) });

describe("recall", () => {
  const rows = [row("Beli galon aqua", "home", "cash", 1), row("beli aqua galon", "home", "cash", 2), row("beli galon aqua", "home", "bca", 3), row("kopi", "food", "cash", 4), row("kopi", "work", "cash", 5)];
  it("gives the category and the usual account of the same words, in any order", () => {
    expect(recall("beli galon aqua", rows)).toEqual({ categoryAppId: "home", accountAppId: "cash" });
  });
  it("takes the category only from two or more agreeing entries; one is a hint for the account alone", () => {
    const one = [row("pijat", "health", "cash", 1)];
    expect(recall("pijat", one)).toEqual({ categoryAppId: null, accountAppId: "cash" });
    expect(recall("pijat", [...one, row("pijat", "health", "bca", 2)]).categoryAppId).toBe("health");
  });
  it("gives no category when the past entries disagree, and nothing for new words", () => {
    expect(recall("kopi", rows).categoryAppId).toBeNull();
    expect(recall("sate", rows)).toEqual({ categoryAppId: null, accountAppId: null });
    expect(recall("", rows)).toEqual({ categoryAppId: null, accountAppId: null });
  });
});

describe("recallLinks", () => {
  const paid = (description: string, amount: number, day: number, links: Partial<LinkedRow> = {}): LinkedRow => ({ ...row(description, "bills", "bca", day), amount, recurringAppId: "parkee", debtAppId: null, analyticsAccountAppId: null, ...links });
  const history = [paid("Parkee", 200_000, 1), paid("parkee", 200_000, 2), paid("Parkee", 210_000, 3)];
  it("ties a new entry to the bill the same words were tied to, at about the same price", () => {
    expect(recallLinks("parkee", 200_000, history).recurringAppId).toBe("parkee");
  });
  it("leaves a small purchase at the same name alone: a payment would mark the period paid", () => {
    expect(recallLinks("parkee", 5_000, history).recurringAppId).toBeNull();
    expect(recallLinks("parkee", null, history).recurringAppId).toBeNull();
  });
  it("needs two entries that agree", () => {
    expect(recallLinks("parkee", 200_000, history.slice(0, 1)).recurringAppId).toBeNull();
    expect(recallLinks("parkee", 200_000, [...history.slice(0, 2), paid("parkee", 200_000, 4, { recurringAppId: null })]).recurringAppId).toBeNull();
  });
  it("takes a debt and a label the same way; a label does not depend on the price", () => {
    const rows = [paid("cat tembok", 90_000, 1, { recurringAppId: null, analyticsAccountAppId: "reno" }), paid("cat tembok", 400_000, 2, { recurringAppId: null, analyticsAccountAppId: "reno" })];
    expect(recallLinks("cat tembok", 10_000, rows)).toEqual({ recurringAppId: null, debtAppId: null, analyticsAccountAppId: "reno" });
  });
});
