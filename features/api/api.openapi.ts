import "server-only";
import { z } from "zod";
import type { Resource } from "./api.resource";
import { resources } from "./api.resources";
import { BODY_MAX, BULK_MAX, PAGE_DEFAULT, PAGE_MAX, RATE_LIMIT } from "./api.rules";

// The OpenAPI 3.1 description of the REST API, served at /api/v1/openapi.json. Built from the same zod
// schemas the actions check with, so it cannot drift from what the API accepts.

/** A body schema as JSON Schema: what a client sends (`io: "input"`), dates as `yyyy-MM-dd` text. */
export function bodySchema(schema: z.ZodType, partial = false): Record<string, unknown> {
  const json = z.toJSONSchema(schema, {
    io: "input",
    unrepresentable: "any",
    override: (ctx) => {
      const def = (ctx.zodSchema as { _zod?: { def?: { type?: string } } })._zod?.def;
      if (def?.type === "date") Object.assign(ctx.jsonSchema, { type: "string", format: "date", description: "yyyy-MM-dd" });
    },
  }) as Record<string, unknown>;
  delete json.$schema;
  if (partial) delete json.required;
  return json;
}

const errorBody = {
  type: "object",
  required: ["error"],
  properties: {
    error: {
      type: "object",
      required: ["code", "message"],
      properties: {
        code: { type: "string", description: "VALIDATION, NOT_FOUND, LINKED, FORBIDDEN, RATE_LIMITED, ... (docs/18-REST-API.md §3)" },
        message: { type: "string", description: "Short English text for logs; act on `code`." },
        details: { type: "object", description: "`fields`: errors by field name. `index`: the bad item of a bulk create." },
      },
    },
  },
};

const errors = {
  "400": { description: "Malformed request", content: { "application/json": { schema: errorBody } } },
  "401": { description: "Missing, unknown, revoked or expired key", content: { "application/json": { schema: errorBody } } },
  "403": { description: "Read-only key, or the key's role cannot do this", content: { "application/json": { schema: errorBody } } },
  "422": { description: "Validation failed", content: { "application/json": { schema: errorBody } } },
  "429": { description: `More than ${RATE_LIMIT} requests a minute; see Retry-After`, content: { "application/json": { schema: errorBody } } },
};

const data = (schema: Record<string, unknown> = {}) => ({ "application/json": { schema: { type: "object", properties: { data: schema } } } });

function paths(resource: Resource): Record<string, unknown> {
  const tag = [resource.name];
  const base: Record<string, unknown> = {};
  const one: Record<string, unknown> = {};
  const idParam = { name: "id", in: "path", required: true, schema: { type: "string" }, description: "The item's appId (a transfer's or split's groupId)." };
  const input = resource.input ? bodySchema(resource.input) : {};

  if (resource.list) {
    base.get = {
      tags: tag,
      summary: `List ${resource.name}`,
      description: resource.summary,
      parameters: [
        ...(resource.filters ?? []).map((f) => ({
          name: f.name,
          in: "query",
          description: f.description,
          schema: f.type === "list" ? { type: "string", description: "Comma separated" } : f.type === "date" ? { type: "string", format: "date" } : { type: f.type },
        })),
        { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: PAGE_MAX, default: PAGE_DEFAULT }, description: "Rows per page (paged lists)." },
        { name: "cursor", in: "query", schema: { type: "string" }, description: "`meta.cursor` of the previous page." },
      ],
      responses: { "200": { description: "The items; `meta.cursor` is the next page or null", content: data({ type: "array" }) }, ...errors },
    };
  }
  if (resource.create) {
    base.post = {
      tags: tag,
      summary: `Create one or many ${resource.name}`,
      description: `An object creates one; an array of up to ${BULK_MAX} creates many.${resource.createMany ? " All or none." : " Item by item: the answer lists each item's result (207 when some failed)."}`,
      requestBody: { required: true, content: { "application/json": { schema: { oneOf: [input, { type: "array", items: input, maxItems: BULK_MAX }] } } } },
      responses: { "201": { description: "Created", content: data() }, "207": { description: "Some items failed" }, ...errors },
    };
  }
  if (resource.update) {
    base.patch = {
      tags: tag,
      summary: `Change many ${resource.name}`,
      description: "An array of objects, each with the `appId` it changes and the fields to change.",
      requestBody: { required: true, content: { "application/json": { schema: { type: "array", maxItems: BULK_MAX, items: { ...bodySchema(resource.input!, true), required: ["appId"] } } } } },
      responses: { "200": { description: "Every item changed", content: data({ type: "array" }) }, "207": { description: "Some items failed" }, ...errors },
    };
    one.patch = {
      tags: tag,
      summary: `Change one of ${resource.name}`,
      description: "Only the fields sent change.",
      parameters: [idParam],
      requestBody: { required: true, content: { "application/json": { schema: bodySchema(resource.input!, true) } } },
      responses: { "200": { description: "Changed", content: data() }, "404": { description: "Not found" }, ...errors },
    };
  }
  if (resource.remove || resource.removeMany) {
    base.delete = {
      tags: tag,
      summary: `Delete many ${resource.name}`,
      description: `\`?ids=a,b\` or a body \`{ "ids": [...] }\`, up to ${BULK_MAX}.`,
      parameters: [{ name: "ids", in: "query", schema: { type: "string" }, description: "Comma separated appIds" }],
      responses: { "200": { description: "Deleted", content: data() }, "207": { description: "Some items failed" }, ...errors },
    };
  }
  if (resource.get) one.get = { tags: tag, summary: `Get one of ${resource.name}`, parameters: [idParam], responses: { "200": { description: "The item", content: data() }, "404": { description: "Not found" }, ...errors } };
  if (resource.replace)
    one.put = {
      tags: tag,
      summary: `Replace one of ${resource.name}`,
      parameters: [idParam],
      requestBody: { required: true, content: { "application/json": { schema: input } } },
      responses: { "200": { description: "Replaced", content: data() }, ...errors },
    };
  if (resource.remove) one.delete = { tags: tag, summary: `Delete one of ${resource.name}`, parameters: [idParam], responses: { "200": { description: "Deleted", content: data() }, ...errors } };

  const result: Record<string, unknown> = {};
  if (Object.keys(base).length) result[`/${resource.name}`] = base;
  if (Object.keys(one).length) result[`/${resource.name}/{id}`] = one;
  return result;
}

export function openApiDocument(): Record<string, unknown> {
  return {
    openapi: "3.1.0",
    info: {
      title: "Prime REST API",
      version: "1",
      description: [
        "Read and change Prime's household data. Make a key in Settings → Connections & API: it signs in as you, with your role or a lower one, read only or read and write.",
        "Send it as `Authorization: Bearer <key>` (or `X-API-Key`). Bodies are JSON (Content-Type: application/json), at most " + `${BODY_MAX / 1_000_000} MB.`,
        `Answers are \`{ "data": ..., "meta": ... }\` or \`{ "error": { "code", "message", "details" } }\`. At most ${RATE_LIMIT} requests a minute per key.`,
        "Dates are yyyy-MM-dd; amounts are in the account's currency unless the field says IDR. Ids are `appId`s (UUID v7).",
      ].join("\n\n"),
    },
    servers: [{ url: "/api/v1" }],
    security: [{ bearer: [] }, { apiKey: [] }],
    components: {
      securitySchemes: {
        bearer: { type: "http", scheme: "bearer", description: "prime_ followed by 40 letters and digits" },
        apiKey: { type: "apiKey", in: "header", name: "X-API-Key" },
      },
    },
    tags: resources.map((r) => ({ name: r.name, description: [r.summary, ...(r.notes ?? [])].join("\n\n") })),
    paths: {
      "/me": {
        get: { tags: ["me"], summary: "Who the key signs in as, and the key's role, access and expiry", responses: { "200": { description: "The user and key", content: data() }, ...errors } },
      },
      ...Object.assign({}, ...resources.map(paths)),
    },
  };
}
