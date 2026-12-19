import { describe, expect, it } from "vitest";
import { recall } from "./assistant.history";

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
