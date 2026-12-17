import { describe, expect, it, vi } from "vitest";

const key = "11111111-1111-4111-8111-111111111111";
const grant = "22222222-2222-4222-8222-222222222222";
const row = (id: number, key_id: string) => ({ id, at: new Date(), table_name: "data_asset", op: "create", source: "api", user_id: null, key_id, before: null, after: null });
const uuidOnly = (rows: unknown[]) =>
  vi.fn(async (args: { where: { id: { in: string[] } } }) => {
    // what Postgres does with a uuid column
    if (args.where.id.in.some((id) => id.includes(":"))) throw new Error("invalid input syntax for type uuid");
    return rows;
  });

vi.mock("server-only", () => ({}));
vi.mock("./prisma", () => ({
  prisma: () => ({
    change_log: { findMany: async () => [row(3, `mcp:${grant}`), row(2, `mcp:${key}`), row(1, key)] },
    users: { findMany: async () => [] },
    api_keys: { findMany: uuidOnly([{ id: key, name: "Laptop" }]) },
    oauth_tokens: { findMany: uuidOnly([{ id: grant, client_id: "c1" }]) },
    oauth_clients: { findMany: async () => [{ client_id: "c1", name: "Claude" }] },
  }),
}));
const { readChanges } = await import("./change-log");

describe("readChanges", () => {
  it("names a connected app and an API key, whichever way the id was written", async () => {
    expect((await readChanges())?.map((c) => c.who)).toEqual(["Claude", "Laptop", "Laptop"]);
  });
});
