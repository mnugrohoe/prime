import "server-only";
import { after, type NextRequest } from "next/server";
import { recordLog } from "@/lib/app-log";
import type { ActionResult } from "@/lib/action-result";
import { runAsApi } from "@/lib/api-context";
import { canAccess } from "@/lib/roles";
import type { CurrentUser } from "@/features/auth";
import { effectiveRole, findKeyByHash, hashKey, hitKey, keyFromHeaders, keyState, recordApiWrite, type ApiKey } from "@/features/api-keys";
import { findUserById } from "@/features/users";
import type { Resource } from "./api.resource";
import { resourceNamed } from "./api.resources";
import {
  BODY_MAX,
  bulkStatus,
  idsOf,
  itemsOf,
  jsonDates,
  limitOf,
  RATE_LIMIT,
  RATE_WINDOW_SECONDS,
  retryAfter,
  statusOf,
  type ApiError,
  type ApiErrorCode,
  type ItemResult,
} from "./api.rules";

// One REST API request (docs/18-REST-API.md §3), from the routes under app/api/v1. In order:
//   1. the key, from `Authorization: Bearer` or `X-API-Key`: known, not revoked, not expired, and its
//      maker still a user who is not locked (401 otherwise, one answer for every case);
//   2. the rate limit per key (429 with Retry-After);
//   3. the resource and operation (404, 405), the key's access (a read-only key cannot write, 403) and
//      its role (403);
//   4. the body: JSON only (415), at most 1 MB (413), parsed (400);
//   5. the operation, run as the key's user through the app's own actions (lib/api-context.ts).
// Every answer is JSON with no caching; a write is kept in api_requests for 90 days.

export type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body, jsonDates), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...SECURITY_HEADERS, ...headers },
  });
}

function failure(code: ApiErrorCode, message: string, details?: Record<string, unknown>, headers?: Record<string, string>): Response {
  const error: ApiError = details ? { code, message, details } : { code, message };
  return json(statusOf(code), { error }, headers);
}

/** An action's result as an answer: `{ data }`, or `{ error }` with the status of its code. */
function answer(result: ActionResult<unknown>, success = 200, headers?: Record<string, string>): Response {
  return result.ok ? json(success, { data: result.data }, headers) : failure(result.error.code, result.error.message, result.error.details, headers);
}

/** Who the key signs in as, or null when it cannot be used. The MCP door uses it too (features/mcp). */
export async function signInWithKey(headers: Headers): Promise<{ key: ApiKey; user: CurrentUser } | null> {
  const raw = keyFromHeaders(headers.get("authorization"), headers.get("x-api-key"));
  if (!raw) return null;
  const key = await findKeyByHash(hashKey(raw));
  if (!key || keyState(key, new Date()) !== "active") return null;
  const maker = await findUserById(key.createdBy);
  if (!maker || maker.adminLocked) return null;
  return {
    key,
    user: {
      id: maker.id,
      name: maker.displayName,
      role: effectiveRole(key.role, maker.role),
      person: maker.person,
      timezone: maker.timezone,
      locale: maker.locale,
      debugMode: false,
    },
  };
}

async function readBody(request: NextRequest, required: boolean): Promise<{ body: unknown } | Response> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > BODY_MAX) return failure("PAYLOAD_TOO_LARGE", `Send at most ${BODY_MAX} bytes.`);
  const text = await request.text();
  if (text.trim() === "") return required ? failure("BAD_REQUEST", "Send a JSON body.") : { body: undefined };
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return failure("UNSUPPORTED_MEDIA_TYPE", "Send Content-Type: application/json.");
  if (new TextEncoder().encode(text).length > BODY_MAX) return failure("PAYLOAD_TOO_LARGE", `Send at most ${BODY_MAX} bytes.`);
  try {
    return { body: JSON.parse(text) };
  } catch {
    return failure("BAD_REQUEST", "The body is not valid JSON.");
  }
}

/** Runs one item at a time: a bulk request that is not all or none reports each item. */
async function eachItem(items: unknown[], run: (item: unknown, index: number) => Promise<ActionResult<unknown>>): Promise<Response> {
  const answers: ActionResult<unknown>[] = [];
  for (const [index, item] of items.entries()) answers.push(await run(item, index));
  return itemsAnswer(answers);
}

/** One result per item, as a bulk request answers. */
function itemsAnswer(answers: ActionResult<unknown>[]): Response {
  const results: ItemResult[] = answers.map((result, index) =>
    result.ok ? { index, ok: true, data: result.data } : { index, ok: false, error: result.error },
  );
  const failed = results.filter((r) => !r.ok).length;
  return json(bulkStatus(results), { data: results, meta: { succeeded: results.length - failed, failed } });
}

const notAllowed = (resource: Resource, method: Method) =>
  failure("METHOD_NOT_ALLOWED", `${method} is not available on /${resource.name}${method === "DELETE" ? "" : " here"}.`);

async function operate(request: NextRequest, method: Method, resource: Resource, id: string | undefined, audit: { items: number }): Promise<Response> {
  const query = request.nextUrl.searchParams;

  if (method === "GET") {
    if (id) return resource.get ? answer(await resource.get(id)) : notAllowed(resource, method);
    if (!resource.list) return notAllowed(resource, method);
    const limit = limitOf(query);
    if (typeof limit !== "number") return failure("VALIDATION", limit.error);
    const page = await resource.list(query, limit, query.get("cursor"));
    if (!page.ok) return answer(page);
    const meta = page.data.cursor === undefined ? { count: page.data.items.length } : { count: page.data.items.length, limit, cursor: page.data.cursor };
    return json(200, { data: page.data.items, meta });
  }

  const read = await readBody(request, method !== "DELETE");
  if (read instanceof Response) return read;
  const { body } = read;
  audit.items = itemCount(request, body);

  if (method === "POST") {
    if (id || !resource.create) return notAllowed(resource, method);
    const parsed = itemsOf(body);
    if ("error" in parsed) return failure("BAD_REQUEST", parsed.error);
    if (!parsed.bulk) return answer(await resource.create(parsed.items[0]), 201);
    if (resource.createMany) return answer(await resource.createMany(parsed.items), 201);
    return eachItem(parsed.items, (item) => resource.create!(item));
  }

  if (method === "PATCH") {
    if (!resource.update) return notAllowed(resource, method);
    if (id) return answer(await resource.update(id, body));
    // many: an array of objects, each with the appId it changes
    const parsed = itemsOf(body);
    if ("error" in parsed) return failure("BAD_REQUEST", parsed.error);
    if (!parsed.bulk) return failure("BAD_REQUEST", "PATCH /{id} changes one item; send an array of objects with `appId` to change many.");
    const withIds = parsed.items.map((item) => ({ appId: (item as { appId?: unknown } | null)?.appId, patch: item }));
    if (resource.updateMany && withIds.every((item) => typeof item.appId === "string")) {
      return itemsAnswer(await resource.updateMany(withIds as { appId: string; patch: unknown }[]));
    }
    return eachItem(parsed.items, async (item) => {
      const appId = (item as { appId?: unknown } | null)?.appId;
      if (typeof appId !== "string") return { ok: false, error: { code: "VALIDATION", message: "Each item needs its appId.", details: { fields: { appId: ["required"] } } } };
      return resource.update!(appId, item);
    });
  }

  if (method === "PUT") {
    if (!id || !resource.replace) return notAllowed(resource, method);
    return answer(await resource.replace(id, body));
  }

  // DELETE
  if (!resource.remove && !resource.removeMany) return notAllowed(resource, method);
  if (id) return resource.remove ? answer(await resource.remove(id)) : notAllowed(resource, method);
  const ids = idsOf(query, body);
  if (!Array.isArray(ids)) return failure("BAD_REQUEST", ids.error);
  if (resource.removeMany) return answer(await resource.removeMany(ids));
  return eachItem(ids, (one) => resource.remove!(one as string));
}

/** How many items a write touched, for the audit. */
function itemCount(request: NextRequest, body: unknown): number {
  if (Array.isArray(body)) return body.length;
  const ids = (body as { ids?: unknown } | null)?.ids;
  if (Array.isArray(ids)) return ids.length;
  return request.nextUrl.searchParams.get("ids")?.split(",").length ?? 1;
}

/** Next's redirect, thrown by a page guard: the key's role does not reach the action. */
const isRedirect = (error: unknown) => typeof (error as { digest?: unknown })?.digest === "string" && (error as { digest: string }).digest.startsWith("NEXT_REDIRECT");

export async function handleApi(request: NextRequest, method: Method, resourceName: string, id?: string): Promise<Response> {
  const started = Date.now();
  let signedIn: Awaited<ReturnType<typeof signInWithKey>>;
  try {
    signedIn = await signInWithKey(request.headers);
  } catch (error) {
    void recordLog("api.auth", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return failure("STORAGE", "The key could not be checked. Try again.");
  }
  if (!signedIn) return failure("UNAUTHENTICATED", "Send a valid API key: Authorization: Bearer <key>.", undefined, { "WWW-Authenticate": 'Bearer realm="prime"' });
  const { key, user } = signedIn;

  let hits: number;
  try {
    hits = await hitKey(key.id, RATE_WINDOW_SECONDS);
  } catch (error) {
    void recordLog("api.rate", error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    return failure("STORAGE", "The request could not be counted. Try again.");
  }
  const reset = retryAfter(new Date());
  const rate = { "X-RateLimit-Limit": String(RATE_LIMIT), "X-RateLimit-Remaining": String(Math.max(0, RATE_LIMIT - hits)), "X-RateLimit-Reset": String(reset) };
  if (hits > RATE_LIMIT) return failure("RATE_LIMITED", `At most ${RATE_LIMIT} requests a minute per key.`, undefined, { ...rate, "Retry-After": String(reset) });

  const withRate = (response: Response) => {
    for (const [name, value] of Object.entries(rate)) response.headers.set(name, value);
    return response;
  };

  if (resourceName === "me") {
    if (method !== "GET" || id) return withRate(failure("METHOD_NOT_ALLOWED", "Only GET /me."));
    return withRate(
      json(200, {
        data: {
          user: { id: user.id, name: user.name, role: user.role, person: user.person, timezone: user.timezone },
          key: { name: key.name, prefix: key.prefix, role: key.role, access: key.access, expiresAt: key.expiresAt },
        },
      }),
    );
  }

  const resource = resourceNamed(resourceName);
  if (!resource) return withRate(failure("NOT_FOUND", `No resource /${resourceName}. See /api/v1/openapi.json.`));
  const writing = method !== "GET";
  if (writing && key.access !== "write") return withRate(failure("FORBIDDEN", "This key is read only."));
  if (!canAccess(user.role, writing ? resource.write : resource.read))
    return withRate(failure("FORBIDDEN", `The key's role (${user.role}) cannot ${writing ? "change" : "read"} /${resource.name}.`));

  let response: Response;
  const audit = { items: 1 };
  try {
    response = await runAsApi(key.id, user, () => operate(request, method, resource, id, audit));
  } catch (error) {
    if (isRedirect(error)) response = failure("FORBIDDEN", `The key's role (${user.role}) cannot do this.`);
    else {
      void recordLog(`api.${resource.name}`, error instanceof Error ? `${error.name}: ${error.message}` : String(error));
      response = failure("STORAGE", "Something went wrong. Try again.");
    }
  }

  if (writing) {
    const { status } = response;
    const path = request.nextUrl.pathname;
    after(() => recordApiWrite({ keyId: key.id, method, path, status, items: audit.items, ms: Date.now() - started }));
  }
  return withRate(response);
}
