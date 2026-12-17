import { describe, expect, it } from "vitest";
import { matchEntries, type NavEntry } from "./nav-search";

const entries: NavEntry[] = [
  { href: "/fuel", label: "BBM", group: "Aset", icon: null },
  { href: "/settings/alerts", label: "Pengingat", group: "Akun Anda", icon: null },
  { href: "/settings/security", label: "Masuk dan keamanan", group: "Akun Anda", icon: null },
];

describe("matchEntries", () => {
  it("finds by any word of the name or the group, ignoring case and accents", () => {
    expect(matchEntries(entries, "keamanan").map((e) => e.href)).toEqual(["/settings/security"]);
    expect(matchEntries(entries, "akun").map((e) => e.href)).toEqual(["/settings/alerts", "/settings/security"]);
    expect(matchEntries(entries, "ASET bbm").map((e) => e.href)).toEqual(["/fuel"]);
  });

  it("lists everything for an empty query, nothing for a miss", () => {
    expect(matchEntries(entries, "  ")).toHaveLength(3);
    expect(matchEntries(entries, "zzz")).toEqual([]);
  });
});
