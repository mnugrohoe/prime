import "server-only";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { canAccess } from "@/lib/roles";
import { recordApiWrite } from "@/features/api-keys";
import { bodySchema, jsonDates, limitOf, PAGE_MAX, resourceNamed, resources, type Resource } from "@/features/api";
import type { McpCaller } from "./mcp.auth";

// Read and change the household's data through the REST API's resources (docs/18-REST-API.md): transactions, transfers,
// splits, accounts, categories, budgets, recurring bills, debts, exchange rates, assets, fuel, maintenance, vendors,
// important dates, reminders. Seven generic tools take the resource's name,
// so an AI app learns the data with `describe_resource` and no tool is written twice. Each resource's own rules and the
// member's role decide what works (the same ones the screens and the REST API keep); a caller with read access never sees the
// tools that change anything. Deleting is a real delete, as in the app, so the tool says so and the client asks first.

type Register = (name: string, config: object, run: (args: never) => Promise<unknown>) => void;

const text = (value: unknown) => JSON.stringify(value, jsonDates);
const reply = (value: unknown, isError = false) => ({ content: [{ type: "text" as const, text: text(value) }], ...(isError ? { isError: true } : {}) });
const answer = (result: ActionResult<unknown>) => (result.ok ? reply({ data: result.data }) : reply({ error: result.error }, true));

const resourceName = z.string().min(1).max(40).describe("A resource name from list_resources, like transactions.");

/** Next's redirect, thrown by a page guard: the member's role does not reach the action. */
const isRedirect = (error: unknown) => typeof (error as { digest?: unknown })?.digest === "string" && (error as { digest: string }).digest.startsWith("NEXT_REDIRECT");

type Operation = "list" | "get" | "create" | "update" | "delete";
const operationsOf = (r: Resource): Operation[] => [r.list && "list", r.get && "get", r.create && "create", (r.update || r.replace) && "update", (r.remove || r.removeMany) && "delete"].filter(Boolean) as Operation[];

/** The resource, when the caller's role may read it (or write it, for a change); else the reply that says why. */
function open(caller: McpCaller, name: string, writing: boolean): { resource: Resource } | { refusal: ReturnType<typeof reply> } {
  const resource = resourceNamed(name);
  if (!resource) return { refusal: reply({ error: { code: "NOT_FOUND", message: `No resource ${name}. Call list_resources.` } }, true) };
  if (!canAccess(caller.user.role, writing ? resource.write : resource.read)) {
    return { refusal: reply({ error: { code: "FORBIDDEN", message: `The member's role (${caller.user.role}) cannot ${writing ? "change" : "read"} ${name}.` } }, true) };
  }
  if (writing && caller.access !== "write") return { refusal: reply({ error: { code: "FORBIDDEN", message: "This connection can only read." } }, true) };
  return { resource };
}

async function guarded(run: () => Promise<unknown>) {
  try {
    return await run();
  } catch (error) {
    if (isRedirect(error)) return reply({ error: { code: "FORBIDDEN", message: "The member's role cannot do this." } }, true);
    throw error;
  }
}

export function registerResourceTools(server: McpServer, caller: McpCaller) {
  const register = server.registerTool.bind(server) as unknown as Register;
  const readOnly = { readOnlyHint: true, openWorldHint: false };

  register(
    "list_resources",
    { description: "The kinds of data you can read or change here, with what each is and which operations it has.", annotations: readOnly },
    async () =>
      reply({
        resources: resources
          .filter((r) => canAccess(caller.user.role, r.read) || canAccess(caller.user.role, r.write))
          .map((r) => ({
            name: r.name,
            summary: r.summary,
            operations: operationsOf(r).filter((op) => (op === "list" || op === "get" ? canAccess(caller.user.role, r.read) : caller.access === "write" && canAccess(caller.user.role, r.write))),
          })),
      }),
  );

  register(
    "describe_resource",
    { description: "The fields, filters and notes of one resource: read this before creating or changing one.", inputSchema: { resource: resourceName }, annotations: readOnly },
    async ({ resource: name }: { resource: string }) => {
      const found = open(caller, name, false);
      if ("refusal" in found) return found.refusal;
      const r = found.resource;
      let fields: unknown = null;
      try {
        if (r.input) fields = bodySchema(r.input);
      } catch {
        // a schema with a transform has no JSON form: the notes still say what to send
      }
      return reply({ name: r.name, summary: r.summary, operations: operationsOf(r), filters: r.filters ?? [], notes: r.notes ?? [], fields });
    },
  );

  register(
    "query",
    {
      description: "List items of a resource, newest first as the app shows them. Filters are the ones describe_resource lists, as text (dates yyyy-MM-dd, lists comma separated). Pass back the cursor for the next page.",
      inputSchema: { resource: resourceName, filters: z.record(z.string(), z.string()).optional(), limit: z.number().int().min(1).max(PAGE_MAX).optional(), cursor: z.string().max(500).optional() },
      annotations: readOnly,
    },
    async ({ resource: name, filters, limit, cursor }: { resource: string; filters?: Record<string, string>; limit?: number; cursor?: string }) => {
      const found = open(caller, name, false);
      if ("refusal" in found) return found.refusal;
      if (!found.resource.list) return reply({ error: { code: "METHOD_NOT_ALLOWED", message: `${name} cannot be listed.` } }, true);
      const query = new URLSearchParams(filters ?? {});
      if (limit !== undefined) query.set("limit", String(limit));
      const size = limitOf(query);
      if (typeof size !== "number") return reply({ error: { code: "VALIDATION", message: size.error } }, true);
      const page = await guarded(() => found.resource.list!(query, size, cursor ?? null));
      if (!("ok" in (page as object))) return page;
      const result = page as ActionResult<{ items: unknown[]; cursor?: string | null }>;
      return result.ok ? reply({ data: result.data.items, meta: { count: result.data.items.length, ...(result.data.cursor !== undefined ? { cursor: result.data.cursor } : {}) } }) : reply({ error: result.error }, true);
    },
  );

  register(
    "get_item",
    { description: "One item of a resource by its appId.", inputSchema: { resource: resourceName, id: z.string().min(1).max(80) }, annotations: readOnly },
    async ({ resource: name, id }: { resource: string; id: string }) => {
      const found = open(caller, name, false);
      if ("refusal" in found) return found.refusal;
      if (!found.resource.get) return reply({ error: { code: "METHOD_NOT_ALLOWED", message: `${name} has no single item.` } }, true);
      const got = await guarded(() => found.resource.get!(id));
      return "content" in (got as object) ? got : answer(got as ActionResult<unknown>);
    },
  );

  // a read-only connection never sees the tools below
  if (caller.access !== "write") return;

  /** Runs a change and keeps it in the audit when the caller is an API key (the audit points at the key's row). */
  async function change(tool: string, name: string, run: () => Promise<ActionResult<unknown>>) {
    const started = Date.now();
    const out = await guarded(run);
    const done = "content" in (out as object) ? (out as ReturnType<typeof reply>) : answer(out as ActionResult<unknown>);
    if (caller.kind === "key") {
      void recordApiWrite({ keyId: caller.id, method: "MCP", path: `/mcp/${tool}/${name}`, status: "isError" in done ? 400 : 200, items: 1, ms: Date.now() - started });
    }
    return done;
  }

  register(
    "create_item",
    {
      description: "Add one item to a resource. Read describe_resource first for the fields. It changes the household's real data.",
      inputSchema: { resource: resourceName, data: z.record(z.string(), z.unknown()).describe("The item's fields, as describe_resource lists them.") },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ resource: name, data }: { resource: string; data: Record<string, unknown> }) => {
      const found = open(caller, name, true);
      if ("refusal" in found) return found.refusal;
      if (!found.resource.create) return reply({ error: { code: "METHOD_NOT_ALLOWED", message: `${name} cannot be added to.` } }, true);
      return change("create_item", name, () => found.resource.create!(data));
    },
  );

  register(
    "update_item",
    {
      description: "Change some fields of one item (send only the fields to change). It changes the household's real data.",
      inputSchema: { resource: resourceName, id: z.string().min(1).max(80), data: z.record(z.string(), z.unknown()).describe("Only the fields to change.") },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ resource: name, id, data }: { resource: string; id: string; data: Record<string, unknown> }) => {
      const found = open(caller, name, true);
      if ("refusal" in found) return found.refusal;
      if (!found.resource.update) return reply({ error: { code: "METHOD_NOT_ALLOWED", message: `${name} cannot be changed with a patch.` } }, true);
      return change("update_item", name, () => found.resource.update!(id, data));
    },
  );

  register(
    "delete_item",
    {
      description: "Delete one item for good. There is no undo. Ask the person before calling it.",
      inputSchema: { resource: resourceName, id: z.string().min(1).max(80) },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ resource: name, id }: { resource: string; id: string }) => {
      const found = open(caller, name, true);
      if ("refusal" in found) return found.refusal;
      if (!found.resource.remove) return reply({ error: { code: "METHOD_NOT_ALLOWED", message: `${name} cannot be deleted.` } }, true);
      return change("delete_item", name, () => found.resource.remove!(id));
    },
  );
}
