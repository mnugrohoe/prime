import { describe, expect, it } from "vitest";
import { fixTypos, spellNumbers, stripTradeWords } from "./assistant.words";

describe("spellNumbers", () => {
  const said = (text: string) => spellNumbers(text).replace(/\s+/g, " ").trim();
  it("reads amounts written as words and keeps the length", () => {
    expect(said("dua puluh ribu bensin")).toBe("20rb bensin");
    expect(said("bayar listrik seratus ribu")).toBe("bayar listrik 100rb");
    expect(said("sejuta lima ratus ribu")).toBe("1500rb");
    expect(said("dua belas ribu lima ratus")).toBe("12500");
    expect(spellNumbers("dua puluh ribu bensin")).toHaveLength("dua puluh ribu bensin".length);
  });
  it("leaves words that are not an amount", () => {
    expect(said("makan dua orang")).toBe("makan dua orang");
    expect(said("ribu")).toBe("ribu");
  });
});

describe("fixTypos", () => {
  it("puts one wrong letter of a question word right", () => {
    expect(fixTypos("aldo cash")).toBe("saldo cash");
    expect(fixTypos("tagihn apa")).toBe("tagihan apa");
    expect(fixTypos("kopi susu")).toBe("kopi susu");
  });
});

describe("stripTradeWords", () => {
  it("drops buying and selling words, keeps a top up", () => {
    expect(stripTradeWords("beli kopi susu")).toBe("kopi susu");
    expect(stripTradeWords("bayar listrik")).toBe("listrik");
    expect(stripTradeWords("jual motor")).toBe("motor");
    expect(stripTradeWords("top up ovo")).toBe("top up ovo");
    expect(stripTradeWords("beli")).toBe("beli");
    expect(stripTradeWords("pembelian pulsa")).toBe("pembelian pulsa");
  });
});

describe("deleting from the chat (owner 2026-12-18)", () => {
  it("reads a request to delete, a yes and a no", async () => {
    const { isDelete, isNo, isYes } = await import("./assistant.words");
    expect(isDelete("hapus kopi tadi")).toBe(true);
    expect(isDelete("delete the last one")).toBe(true);
    expect(isDelete("kopi 25rb cash")).toBe(false);
    expect(isYes("ya")).toBe(true);
    expect(isYes("Yes.")).toBe(true);
    expect(isYes("ya tapi ganti kategori")).toBe(false);
    expect(isNo("tidak")).toBe(true);
    expect(isNo("batal")).toBe(true);
    expect(isNo("tidak usah, kopi 20rb")).toBe(false);
  });
});
