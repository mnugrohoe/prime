import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { whereToFilters } from "./data-store.rules";
import { prismaFieldMap, prismaNullableMap } from "./prisma-fields";
import { prismaFields, prismaNullable } from "./prisma-fields.rules";
import { dbRow, filtersToWhere, isRetryableConnectError, isUniqueViolation, orderOf, plainRow, selectOf } from "./prisma-rows";

describe("prisma-fields", () => {
  it("matches prisma/schema.prisma (run pnpm db:generate after a schema change)", () => {
    const schema = readFileSync(join(import.meta.dirname, "..", "prisma", "schema.prisma"), "utf8");
    expect(prismaFieldMap).toEqual(prismaFields(schema));
    expect(prismaNullableMap).toEqual(prismaNullable(schema));
  });

  it("reads days, times, decimals, big ints and json", () => {
    const map = prismaFields(`model t {\n  a DateTime? @db.Date\n  b DateTime @db.Timestamptz(6)\n  c Decimal? @db.Decimal\n  d BigInt @id\n  e Json\n  f String\n  g String[]\n}\n`);
    expect(map).toEqual({ t: { a: "day", b: "time", c: "decimal", d: "bigint", e: "json" } });
    expect(prismaNullable(`model t {
  a DateTime? @db.Date
  f String
}
`)).toEqual({ t: ["a"] });
  });
});

describe("plainRow", () => {
  it("gives the shape supabase-js returned", () => {
    const row = plainRow("data_transaction", {
      app_id: "x",
      date: new Date("2026-12-08T00:00:00.000Z"),
      amount: { toString: () => "1250.50" },
      updated_at: new Date("2026-12-08T03:04:05.006Z"),
      description: null,
    });
    expect(row).toEqual({ app_id: "x", date: "2026-12-08", amount: 1250.5, updated_at: "2026-12-08T03:04:05.006Z", description: null });
    expect(plainRow("sync_outbox", { id: BigInt(12) })).toEqual({ id: 12 });
  });
});

describe("dbRow", () => {
  it("turns text days and times into Dates and drops undefined", () => {
    expect(dbRow("data_transaction", { date: "2026-12-08", updated_at: "2026-12-08T03:04:05.006Z", amount: 5, x: undefined })).toEqual({
      date: new Date("2026-12-08T00:00:00.000Z"),
      updated_at: new Date("2026-12-08T03:04:05.006Z"),
      amount: 5,
    });
    expect(dbRow("sync_outbox", { tab: "x", payload: null })).toEqual({ tab: "x" });
  });
});

describe("filtersToWhere", () => {
  const schema = { date: "date", description: "string", amount: "number", person: "string" };
  it("maps every operator", () => {
    const filters = whereToFilters(
      { id: "a", date: { gte: new Date("2026-12-01T00:00:00Z") }, description: { contains: "50%_off" }, person: null, amount: { in: [1, 2], ne: 3 } },
      schema,
    );
    expect(filtersToWhere("data_transaction", filters)).toEqual({
      AND: [
        { app_id: { equals: "a" } },
        { date: { gte: new Date("2026-12-01T00:00:00.000Z") } },
        { description: { contains: "50%_off", mode: "insensitive" } },
        { person: null },
        { amount: { in: [1, 2] } },
        { amount: { not: 3 } },
      ],
    });
    expect(filtersToWhere("data_transaction", whereToFilters({ description: { startsWith: "Gr" } }, schema))).toEqual({
      description: { startsWith: "Gr", mode: "insensitive" },
    });
    expect(filtersToWhere("data_transaction", [])).toEqual({});
  });
});

describe("orderOf and selectOf", () => {
  it("puts nulls last only on columns that can be empty", () => {
    expect(orderOf("data_transaction", "date", false)).toEqual({ date: { sort: "desc", nulls: "last" } });
    expect(orderOf("data_transaction", "app_id", true)).toEqual({ app_id: "asc" });
  });
  it("reads a column list", () => {
    expect(selectOf("app_id, date")).toEqual({ app_id: true, date: true });
    expect(selectOf("*")).toBeUndefined();
  });
});

describe("isUniqueViolation", () => {
  it("knows Prisma's and Postgres's unique errors, and which index", () => {
    const email = { code: "P2002", meta: { driverAdapterError: { cause: { constraint: { index: "users_email_key" } } } }, message: "x" };
    expect(isUniqueViolation(email)).toBe(true);
    expect(isUniqueViolation(email, "email")).toBe(true);
    expect(isUniqueViolation({ code: "P2002", meta: { target: ["username"] }, message: "x" }, "email")).toBe(false);
    expect(isUniqueViolation(new Error('duplicate key value violates unique constraint "x" (23505)'))).toBe(true);
    expect(isUniqueViolation(new Error("timeout"))).toBe(false);
  });
});

describe("isRetryableConnectError", () => {
  it("tries again on a busy pooler, a timeout or a dropped network", () => {
    expect(isRetryableConnectError(new Error("timeout exceeded when trying to connect"))).toBe(true);
    expect(isRetryableConnectError(Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }))).toBe(true);
    expect(isRetryableConnectError(new Error("MaxClientsInSessionMode: max clients reached"))).toBe(true);
    expect(isRetryableConnectError(Object.assign(new Error("sorry, too many clients already"), { code: "53300" }))).toBe(true);
  });
  it("does not retry what fails the same way every time", () => {
    expect(isRetryableConnectError(Object.assign(new Error("password authentication failed for user"), { code: "28P01" }))).toBe(false);
    expect(isRetryableConnectError(new Error("Tenant or user not found"))).toBe(false);
    expect(isRetryableConnectError(Object.assign(new Error('database "x" does not exist'), { code: "3D000" }))).toBe(false);
    expect(isRetryableConnectError(null)).toBe(false);
  });
});
