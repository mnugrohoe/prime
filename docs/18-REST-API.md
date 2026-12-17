# 18. REST API: keys, endpoints, security

**Status:** Built 2026-12-07 (owner request), v0.1.6.
**Related:** [5 API](05-API.md) · [11 AUTH & SECURITY](11-AUTH-SECURITY.md) · [4 DATABASE](04-DATABASE.md) · agent skill [`skills/prime-api`](../skills/prime-api/SKILL.md)

Scripts, shortcuts and other apps read and change the household's data over HTTPS at `/api/v1`. The OpenAPI 3.1 description is served at `/api/v1/openapi.json`. It is built from the same zod schemas the actions check with, so it always matches what the API accepts.

---

## 1. Quick start
1. In Prime, open **Settings → API keys → Make an API key**. Pick a name, a role (yours or a lower one), *Read only* or *Read and write*, and when the key expires. Copy the key: Prime shows it only once.
2. Call the API with the key:

```sh
curl -H "Authorization: Bearer $PRIME_KEY" https://primehome-app.vercel.app/api/v1/me
curl -H "Authorization: Bearer $PRIME_KEY" "https://primehome-app.vercel.app/api/v1/transactions?from=2026-12-01&q=coffee"
curl -X POST -H "Authorization: Bearer $PRIME_KEY" -H "Content-Type: application/json" \
  -d '{"date":"2026-12-07","person":"Bersama","categoryAppId":"…","accountAppId":"…","amount":25000,"description":"Coffee"}' \
  https://primehome-app.vercel.app/api/v1/transactions
```

---

## 2. API keys (Settings → API keys)
- **Every user** makes keys for themselves (owner, 2026-12-07). A key signs in to the API **as its maker**, like a password that only the API accepts. It never opens the app's pages, and the app's session cookie never works on the API.
- **Role:** the maker's role or a lower one. On each request the key acts with the lower of its own role and the maker's current role, so a maker moved down to Member takes their Admin keys down too. A locked or deleted maker's keys stop working.
- **Access:** *read* (GET only) or *write* (GET, POST, PATCH, PUT, DELETE).
- **Expiry** is chosen when the key is made (owner: "time is very relative"). The choices are 1 hour, 1 day, 7, 30 or 90 days, a year, never, or a custom number of minutes, hours or days, from 5 minutes to 10 years. A key cannot be extended: make a new one.
- **Revoke:** you revoke your own keys. Admins and Developers see every key in the household and can revoke any key whose role is not above theirs, for example one that leaked. Revoking takes effect at once and cannot be undone.
- **Format:** `prime_` followed by 40 random letters and digits (about 238 bits, from `crypto.randomBytes`). Prime stores only the key's SHA-256 (`api_keys.key_hash`) and its first 12 characters, so the list can tell keys apart. Making and revoking keys is noted in the server log (Settings → Developer), with the key's name and prefix only.
- **Last used** is updated once per rate window (one minute).

---

## 3. Requests and answers
- **Base:** `/api/v1`. Send the key as `Authorization: Bearer <key>` or `X-API-Key: <key>`.
- **Bodies:** JSON with `Content-Type: application/json` (otherwise 415), at most 1 MB (otherwise 413).
- **Success:** `{ "data": …, "meta": … }`. `meta` holds `count`, plus `limit` and `cursor` on paged lists.
- **Error:** `{ "error": { "code", "message", "details" } }`. Act on `code`; `message` is short English for logs. `details.fields` holds the errors by field name, and `details.index` names the bad item of a bulk create.
- **Fields** are the app's own names: `appId` for an item's id (UUID v7), and `categoryAppId`, `accountAppId` and so on for links. Calendar dates are `yyyy-MM-dd` both ways; other times are full ISO. Amounts are in the account's currency unless the field ends in `Idr`.
- **Rate limit:** 120 requests a minute per key. Every answer carries `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` (seconds). Over the limit the answer is 429 with `Retry-After`.
- **Headers on every answer:** `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a `Content-Security-Policy` that allows nothing. There are no CORS headers, so a web page on another site cannot call the API from a browser. Call it from a server, a script or an app.

| Status | `code` | When |
|---|---|---|
| 200 / 201 | | Done (201: created) |
| 207 | | A bulk request where some items failed: `data` lists each item's result |
| 400 | `BAD_REQUEST` | Body not JSON, not an object or array, a bad `ids` list |
| 401 | `UNAUTHENTICATED` | No key, or a wrong, revoked or expired key, or its maker is locked (one answer for all of these) |
| 403 | `FORBIDDEN` | A read-only key writing, or a role that cannot do this |
| 404 | `NOT_FOUND` | No such resource or item |
| 405 | `METHOD_NOT_ALLOWED` | The resource has no such operation (an account cannot be deleted) |
| 409 | `LINKED` / `CONFLICT` | Rows point to it, or a log made it (change it there) |
| 413 / 415 | `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE` | Body over 1 MB / not JSON |
| 422 | `VALIDATION`, `RATE_MISSING` | Input refused; see `details.fields` |
| 423 | `LOCKED` | |
| 429 | `RATE_LIMITED` | Over 120 requests a minute |
| 500 | `STORAGE` | A database failure, logged in Settings → Developer |
| 503 | `SHEETS_BUSY`, `SHEETS_ACCESS` | Google Sheets quota or access (sync only) |

### One or many
| Operation | One | Many (up to 200) |
|---|---|---|
| Create | `POST /{resource}` with an object | `POST /{resource}` with an array. Transactions: all or none, in one write. Other resources: item by item, each result reported (207 when some fail) |
| Change | `PATCH /{resource}/{appId}`: only the fields sent change | `PATCH /{resource}` with an array of objects, each with its `appId` |
| Replace | `PUT /transfers/{groupId}`, `PUT /splits/{groupId}`: the whole thing again | |
| Delete | `DELETE /{resource}/{appId}` | `DELETE /{resource}?ids=a,b` or a body `{ "ids": [...] }` |
| Read | `GET /{resource}/{appId}` | `GET /{resource}` with filters |

---

## 4. Resources
Members read and write everything below except where the table says otherwise. Each operation runs the app's own server action as the key's user, so the API keeps every rule the screens keep (links checked, fixed categories kept, a transfer balanced, a row made by a log left to that log).

| Resource | Read | Write | Operations | Notes |
|---|---|---|---|---|
| `/me` | any key | | GET | The key's user, role, access and expiry |
| `/transactions` | Member | Member | list, get, create (bulk: all or none), PATCH, bulk PATCH, delete, bulk delete | Filters: `from`, `to`, `category`, `account`, `person`, `notCategory`, `notAccount`, `notPerson` (comma lists), `q`, `min`, `max`; `limit` 1–200 (50), `cursor`. Newest first. Deleting a transfer or split leg deletes the whole group |
| `/transfers` | Member | Member | get, create, PUT, delete (by `groupId`) | Same body as the transfer form: `from`, `to`, optional `fees` |
| `/splits` | Member | Member | get, create, PUT, delete (by `groupId`) | `lines`: 2 to 20 |
| `/accounts` | Member | Member | list (`active`), get, create, PATCH | With `balance`, `balanceIdr`, `remaining`. Never deleted: PATCH `active: false`. `openingBalance` works on create only |
| `/categories` | Member | Member | list (`active`), get, create, PATCH | `parentAppId` (its group), `remarks` (what it is for) and `keywords`. Never deleted: PATCH `active: false` archives it. A group is not picked for transactions (422 `group`); filtering transactions by a group includes its children |
| `/analytics-accounts` | Member | Member | list (`active`), get, create, PATCH | Deactivate instead of delete |
| `/budgets` | Member | Member | list, get, create, PATCH, delete | `amountIdr` a month, `startDate`, `endDate` |
| `/recurring` | Member | Member | list (`active`), get, create, PATCH, delete | `schedule`: weekday 1–7, day 1–31 or `MM-DD` by `type`. Delete answers LINKED when payments point to it: set `endDate` |
| `/debts` | Member | Member | list (`active`), get, create, PATCH, delete | `paid`, `remaining`, `active` come from the spreadsheet's formulas (null until the sync) |
| `/exchange-rates` | Member | **Admin** | list, get, create, PATCH, delete | IDR per unit; IDR itself is always 1 and cannot be written. The midnight job refreshes the rates |
| `/assets` | Member | Member | list (`type`, `status`), get, create, PATCH | Vehicles and other assets. Never deleted: `status`. A new vehicle takes `taxDue`, `plateDue`, `insuranceDue` |
| `/vendors` | Member | Member | list (`active`), get, create, PATCH | Deactivate instead of delete |
| `/fuel-types` | Member | Member | list, get, create, PATCH | `pricePerLiter` in IDR |
| `/fuel-logs` | Member | Member | list (`asset`, `from`, `to`), get, create, PATCH, delete | Makes, changes and removes its expense. `totalCost` or `liters`: the other is worked out from the price |
| `/maintenance-rules` | Member | Member | list (`asset`, `active`), get, create, PATCH | `intervalMonths`, `intervalKm` or both |
| `/maintenance-logs` | Member | Member | list (`asset`, `from`, `to`), get, create, PATCH, delete | A cost makes its expense; `costIdr: null` or delete removes it |
| `/important-dates` | Member | Member | list (`kind`, `active`), get, create, PATCH, delete | `userIds`: who is reminded (the key's user when left out) |
| `/reminders` | Member | Member | list (`status`, `from`, `to`), get, PATCH | Paged, latest first. PATCH `status: "DONE"` or `read: true`. An important date's reminder shows only to the members it names |
| `/sync` | | **Admin** | POST `{}` | Runs Sync now with Google Sheets |

Not in the API, on purpose: API keys themselves (a key cannot make keys), members and logins, passwords, settings, the import from Excel, and the data export.

---

## 5. How it is built (for maintainers)
- **Routes:** `app/api/v1/[resource]/route.ts`, `app/api/v1/[resource]/[id]/route.ts` and `app/api/v1/openapi.json/route.ts`. The proxy skips `/api`, so these routes are the whole check.
- **Handler:** `features/api/api.handler.ts`. In order, it checks:
  1. the key (hash lookup, state, maker);
  2. the rate limit (`api_hit` RPC: one atomic upsert per key and minute);
  3. the resource and method;
  4. the key's access and role (`canAccess`);
  5. the body.

  It then runs the operation inside `runAsApi` (`lib/api-context.ts`, AsyncLocalStorage).
- **Acting as the user:** while a request runs, `getCurrentUser()` returns the key's user, so `requireSession` and `requireAdmin` in the actions work unchanged. `sheetsChanged()` expires the cache with `revalidateTag(tag, { expire: 0 })`, because `updateTag` works only in a server action. Work scheduled for after the response (the copy to the spreadsheets, the history rebuild, the lists copy) runs once per request, not once per item (`onceAfterResponse`).
- **Resources:** `features/api/api.resources.ts` lists them. `listResource` (in `api.resource.ts`) builds the common list, get, create, PATCH and delete from a feature's list and save functions. To add a resource, add its actions to the feature first, then one entry here; the OpenAPI file follows by itself.
- **Audit:** every write (status, method, path, item count, time) goes to `api_requests` after the response. The midnight job deletes entries older than 90 days (step `apiLog`).
- **Tables** (migration 0016): `api_keys`, `api_rate`, `api_requests`, all with row security on and the server role only.
- **Tests:** `features/api/api.rules.test.ts`, `features/api-keys/api-key.rules.test.ts`. The live check on the development project (2026-12-07) covered:
  - every resource's create, change and delete;
  - bulk create (all or none, with the bad row's index) and bulk PATCH (207);
  - transfer create, get and delete;
  - the LINKED guards;
  - 400, 401, 403 (read-only key), 404, 405, 415 and 422;
  - revoking a key, which then gets 401.
