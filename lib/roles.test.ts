import { describe, expect, it } from "vitest";
import { canAccess, toRole } from "./roles";
import { looksLikeSpreadsheet, spreadsheetIdFrom, spreadsheetUrl } from "./sheets-link";

describe("roles", () => {
  it("lets each role open its own level and the ones below", () => {
    expect([canAccess("MEMBER", "member"), canAccess("MEMBER", "admin"), canAccess("MEMBER", "developer")]).toEqual([true, false, false]);
    expect([canAccess("ADMIN", "member"), canAccess("ADMIN", "admin"), canAccess("ADMIN", "developer")]).toEqual([true, true, false]);
    expect([canAccess("DEVELOPER", "member"), canAccess("DEVELOPER", "admin"), canAccess("DEVELOPER", "developer")]).toEqual([true, true, true]);
  });

  it("reads anything unknown as MEMBER, the least access", () => {
    expect(toRole("ADMIN")).toBe("ADMIN");
    for (const value of ["admin", "OWNER", null, undefined, 1, {}]) expect(toRole(value)).toBe("MEMBER");
  });
});

describe("spreadsheet links", () => {
  const id = "1HluPMJIgQRO3_9KtlILMMtxv-sMxJljMI7g_VrYqJjE";

  it("takes the id from a pasted link or the id itself", () => {
    expect(spreadsheetIdFrom(`https://docs.google.com/spreadsheets/d/${id}/edit?gid=0#gid=0`)).toBe(id);
    expect(spreadsheetIdFrom(`  ${id}  `)).toBe(id);
  });

  it("knows what looks like a spreadsheet", () => {
    expect(looksLikeSpreadsheet(id)).toBe(true);
    expect(looksLikeSpreadsheet(`https://docs.google.com/spreadsheets/d/${id}/edit`)).toBe(true);
    expect(looksLikeSpreadsheet("hello")).toBe(false);
    expect(looksLikeSpreadsheet("https://example.com/not/a/sheet")).toBe(false);
  });

  it("builds the link that opens it", () => {
    expect(spreadsheetUrl(id)).toBe(`https://docs.google.com/spreadsheets/d/${id}/edit`);
  });
});
