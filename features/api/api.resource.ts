import "server-only";
import type { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import type { Access } from "@/lib/roles";
import { merged } from "./api.rules";

// What a REST API resource is (docs/18-REST-API.md §4): who may read and write it, and which of the
// operations it has. Each operation runs the app's own server actions and queries, so the API keeps
// every rule the screens keep. Missing operations answer 405.

type Result = ActionResult<unknown>;

export interface ListPage {
  items: unknown[];
  /** Pass back as `cursor` for the next page; null when there is none. Absent: the list is not paged. */
  cursor?: string | null;
}

export interface FilterDoc {
  name: string;
  type: "string" | "number" | "date" | "list" | "boolean";
  description: string;
}

export interface Resource {
  /** The path segment: /api/v1/<name>. */
  name: string;
  summary: string;
  read: Access;
  write: Access;
  /** For the OpenAPI description: the body of a create (and of a PATCH, every field optional). */
  input?: z.ZodType;
  filters?: FilterDoc[];
  notes?: string[];
  list?(query: URLSearchParams, limit: number, cursor: string | null): Promise<ActionResult<ListPage>>;
  get?(id: string): Promise<Result>;
  create?(item: unknown): Promise<Result>;
  /** All or none, in one write. Without it, a bulk create runs `create` item by item. */
  createMany?(items: unknown[]): Promise<Result>;
  update?(id: string, patch: unknown): Promise<Result>;
  /** A bulk PATCH in one write, one result per item. Without it, a bulk PATCH runs `update` item by item. */
  updateMany?(items: { appId: string; patch: unknown }[]): Promise<Result[]>;
  /** PUT: the whole item again (transfers and splits, which are edited as a whole). */
  replace?(id: string, body: unknown): Promise<Result>;
  remove?(id: string): Promise<Result>;
  /** Without it, a bulk delete runs `remove` id by id. */
  removeMany?(ids: string[]): Promise<Result>;
}

/** The item with this appId from a list, or NOT_FOUND. */
export async function findIn<T extends { appId: string }>(read: () => Promise<T[]>, id: string, what: string): Promise<ActionResult<T>> {
  const item = (await read()).find((x) => x.appId === id);
  return item ? ok(item) : fail("NOT_FOUND", `${what} not found`);
}

/**
 * A list resource made of the app's functions: `all` reads every item; `save(null, x)` adds,
 * `save(id, x)` changes; a PATCH sends its fields over the current ones. `setActive`, when given, takes
 * an `active` field in a PATCH; `toInput` turns a read item into what `save` takes.
 */
export function listResource<T extends { appId: string }>(spec: {
  name: string;
  summary: string;
  what: string;
  read: Access;
  write: Access;
  input: z.ZodType;
  notes?: string[];
  all: () => Promise<T[]>;
  filter?: (items: T[], query: URLSearchParams) => T[] | { error: string };
  filters?: FilterDoc[];
  toInput?: (item: T) => Record<string, unknown>;
  save: (id: string | null, input: never) => Promise<Result>;
  setActive?: (id: string, active: boolean) => Promise<Result>;
  remove?: (id: string) => Promise<Result>;
  /** Values a create may leave out; the sent fields go over them. */
  blank?: () => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** Works out fields from the ones sent, on a create and a PATCH. */
  complete?: (value: Record<string, unknown>, sent: Record<string, unknown>) => Record<string, unknown>;
  /** `active` is a field of the input itself, saved like any other. */
  activeInInput?: boolean;
}): Resource {
  const toInput = spec.toInput ?? ((item: T) => item as Record<string, unknown>);
  const save = spec.save as (id: string | null, input: unknown) => Promise<Result>;
  const complete = spec.complete ?? ((value: Record<string, unknown>) => value);
  return {
    name: spec.name,
    summary: spec.summary,
    read: spec.read,
    write: spec.write,
    input: spec.input,
    notes: spec.notes,
    filters: spec.filters,
    async list(query) {
      const items = await spec.all();
      const kept = spec.filter ? spec.filter(items, query) : items;
      if ("error" in kept) return fail("VALIDATION", kept.error);
      return ok({ items: kept });
    },
    get: (id) => findIn(spec.all, id, spec.what),
    async create(item) {
      const sent = item as Record<string, unknown>;
      return save(null, complete({ ...(await spec.blank?.()), ...sent }, sent));
    },
    async update(id, patch) {
      const found = await findIn(spec.all, id, spec.what);
      if (!found.ok) return found;
      const next = merged(toInput(found.data), patch);
      if ("error" in next) return fail("VALIDATION", next.error);
      const sent = patch as Record<string, unknown>;
      if (spec.activeInInput) {
        const saved = await save(id, complete(next.value, sent));
        return saved.ok ? ok({ appId: id }) : saved;
      }
      const { active, ...fields } = sent;
      if (active !== undefined && (typeof active !== "boolean" || !spec.setActive))
        return fail("VALIDATION", spec.setActive ? "active must be true or false" : `${spec.what} has no active field to set`, { fields: { active: ["invalid"] } });
      // a PATCH of `active` alone only switches it
      if (Object.keys(fields).filter((key) => key !== "appId").length > 0) {
        const saved = await save(id, complete(next.value, sent));
        if (!saved.ok) return saved;
      }
      if (typeof active === "boolean" && spec.setActive) {
        const switched = await spec.setActive(id, active);
        if (!switched.ok) return switched;
      }
      return ok({ appId: id });
    },
    remove: spec.remove,
  };
}
