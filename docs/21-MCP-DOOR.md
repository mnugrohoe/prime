# 21. MCP DOOR: the MCP door (C8, Q127, Q128)

Prime is an MCP server, so another AI app (Claude, ChatGPT, an MCP client such as Claude Code or the MCP Inspector) can read the household's data, and with the member's consent change it, **as that member**. This is not the dev-time MCP servers in [12](12-MCP-CONNECTION.md).

## Endpoint
`POST /api/mcp` (Streamable HTTP, stateless: a server per request, JSON answers; GET and DELETE answer 405). Code: `features/mcp`. Every tool runs inside `runAsApi` (`lib/api-context.ts`), so it goes through the app's own actions, role checks and change log.

## Who may call
| Credential | How | Access |
|---|---|---|
| API key | `Authorization: Bearer prime_…` (Settings → API keys) | the key's access (read or write) |
| OAuth 2 token | `Authorization: Bearer pmt_…` | the scope the member ticked: read, or read and write |

Both resolve to the same thing: a member, read or write, an id for the rate limit (120 calls a minute: in the database for a key, in memory per instance for an OAuth grant). A locked member, a revoked or expired credential, or a token issued for another resource gets 401 with `WWW-Authenticate: Bearer resource_metadata="…"`.

## Tools
- Read (always): `get_balances`, `get_spending`, `get_budget_left`, `get_bills_due`, `get_todos` (the assistant's summaries) and `list_resources`, `describe_resource`, `query`, `get_item` over the REST API's resources (transactions, transfers, splits, accounts, categories, analytics-accounts, budgets, recurring, debts, exchange-rates, assets, vendors, fuel-types, fuel-logs, maintenance-rules, maintenance-logs, important-dates, reminders).
- Write (only with write access, otherwise they do not exist): `create_item`, `update_item`, `delete_item`. Each resource keeps its own role rules; a delete is a real delete and its description says so. Writes by a key land in `api_requests`; all of them in the change log (source "api").

## OAuth 2 (MCP authorization spec 2025-06-18 / 2026-07-28)
Authorization code with PKCE **S256 only**; public clients (no secret); refresh tokens rotated on every use; a replayed code or refresh token revokes the whole grant (family). Only SHA-256 hashes are stored (migration 0013). Access token 1 hour, refresh 30 days, code 5 minutes.

| Endpoint | Path |
|---|---|
| Protected resource metadata (RFC 9728) | `/.well-known/oauth-protected-resource` and `…/api/mcp` |
| Authorization server metadata (RFC 8414) | `/.well-known/oauth-authorization-server` |
| Dynamic client registration (RFC 7591) | `POST /api/oauth/register` |
| Authorization endpoint | `GET /api/oauth/authorize` (checks the request, then opens the page) |
| Sign-in + consent page | `/oauth/authorize` (outside the app shell; Connect needs a Developer) |
| Token | `POST /api/oauth/token` |

### The authorize step (2026-12-16)
The page never takes the browser's login on trust (the proxy only checks a cookie's signature, so a signed-out session used to slip through and then lose the request on the way to the login page):
1. `GET /api/oauth/authorize` checks the request first (`checkAuthorizeRequest`). An unknown client or a redirect address that is not registered exactly is shown on Prime's own page and never redirected. Any other mistake (`unsupported_response_type`, `invalid_request` for no PKCE, not S256 or a bad challenge, `invalid_target` for another `resource`) is shown on Prime's own page too and logged, never redirected: anyone can register a client, so an automatic error redirect would let Prime's address forward to any site (audit S6, 2026-12-17). `prompt=none` gets no instant answer either, which would tell any site whether the browser is signed in; it opens the page like any request. Only the member's Connect or Cancel sends the browser back to the client (`code`, or `access_denied`, with `state` and `iss`). Registration takes at most 10 clients an hour from one address (per server instance).
2. The page `/oauth/authorize` is an open path in the proxy and checks the session against the database itself. No live session, or `prompt=login`: it shows a sign-in form on the page; the sign-in returns to the same request (without `prompt`).
3. Signed in: it names the account ("Signed in as …") with **Use another account**, which ends this browser's session only and shows the sign-in again. A member who is not a Developer sees why and can switch or Cancel.
4. **Connect** (read, plus the write switch) or **Cancel**. Both always answer the client: a code, or `access_denied`. A session that died while the page was open goes back to the sign-in, with the request kept.

Rules kept in code (`mcp.oauth.rules.ts`, tested): redirect addresses are https, or http on localhost, no fragment, and must match a registered one **exactly**; a self-registered client is shown as "not verified"; **write is a separate switch, off by default**; the `resource` (RFC 8707) must be this server's `/api/mcp`; `iss` is returned (RFC 9207). The issuer is never taken from the request: `APP_URL`, else `VERCEL_PROJECT_PRODUCTION_URL`, else `http://localhost:3000` in development. Settings → API keys lists connected apps (Developer) with Disconnect, which cuts a grant at once.

Not built: Client ID Metadata Documents (the newest spec prefers them; dynamic registration is kept for older clients), a scope per resource, a per-grant rate limit in the database.

## What is verified, and what is not
Verified on localhost (development database) with the MCP SDK's own OAuth client and a real browser (before the 2026-12-16 authorize step; the new endpoint is covered by `mcp.authorize.endpoint.test.ts`, the page is not yet tried in a browser): discovery, registration, consent, PKCE exchange, tools over OAuth (read grant: 9 tools; write grant: 12), refresh rotation, replay revoking the family, a used code refused, an unregistered redirect address and PKCE `plain` refused, Disconnect cutting a token. **Not verified:** claude.ai, ChatGPT and the Gemini app. They connect from the internet, so they need a public HTTPS address (a deploy, the owner's call) and their own custom-connector support. A preview deployment is not enough for OAuth: without `APP_URL` it advertises the production address.

### Gemini app (Google's help, read 2026-12-16)
[Connect custom apps](https://support.google.com/gemini/answer/17209137): **18 or over and in the US**, a personal Google account (no Workspace), History on, English only. Added on gemini.google.com only (Settings → Connected Apps → Custom apps, the MCP server URL), then usable on mobile with `@`. A Client ID and secret are asked only when the server has no dynamic registration; Prime has it. So a household outside the US cannot use it yet. Not tried: Prime registers public clients only (`token_endpoint_auth_method` none, at most 5 redirect addresses), and Google's developer guide asks servers not to rotate refresh tokens, which Prime does.

### Other clients (their documentation read 2026-12-17; none tried after these changes)
ChatGPT connect failed on 2026-12-16; the step it failed at is not known (runtime logs had expired). Hardened since, to be re-tried after a deploy: `state` is returned whole (it was cut at 500), any port for http loopback addresses (RFC 8252 §7.3), a trailing slash on `resource`, `client_id` from HTTP Basic, a requested secret method answered with `none`, a 401 challenge on GET, and refusals logged as `mcp.oauth.*` warnings (reasons only, 10 a minute per instance).

| Client | Note |
|---|---|
| ChatGPT | DCR, PKCE S256, `resource`: matches. Custom servers are added under Plugins |
| Codex, Gemini CLI | loopback port varies: covered now. Gemini CLI: use `httpUrl`, not `url` |
| Qwen Code | default `localhost:7777`; use `httpUrl` |
| DeepSeek Harness | DCR on first authorization; rejects redirects, so give the final `/api/mcp` address |
| Gemini app | Google asks servers not to rotate refresh tokens; Prime keeps rotating (security). US only |

Not changed on purpose: refresh rotation, exact https addresses, no Client ID Metadata Documents (the server would fetch a caller's URL: SSRF).

## For the AI that connects: the guide
The server sends its guide as the MCP `instructions` on connect (`features/mcp/mcp.guide.ts`); the same text is the local skill `prime-mcp` (gitignored, like `assistant-fallback`). Keep the three in step.

```text
instructions` (most clients put them in the model's context on connect).
// The same text is kept as the local skill `prime-mcp` and in docs/21-MCP-DOOR.md. Facts here were checked against the live tools.

export const GUIDE = `Prime is a household finance app (IDR). You act as the signed-in member, through their role.

Start here:
1. For a question about money, use the summary tools first: get_balances, get_spending, get_budget_left, get_bills_due, get_todos. They answer in one call.
2. For anything else, call list_resources, then describe_resource for the one you need (its notes and filters), then query / get_item.
3. Never invent an id. Ids (appId) come from query results (accounts, categories, transactions).

Reading: query takes filters as text (dates yyyy-MM-dd, lists comma separated, q for text search) and a limit up to 200; pass the returned cursor for the next page.

Changing (only if create_item, update_item and delete_item are listed; a read-only connection does not have them):
- Say what you will change and get the person's yes first. Do one item at a time and tell them the result.
- create_item transactions: {date, person, categoryAppId, accountAppId, amount, description}. Amounts are positive numbers in rupiah. Look up the account and category appIds with query first.
- update_item sends only the fields that change. delete_item is a real delete with no undo: ask first, every time.
- A transfer or a split is changed or deleted as a whole (any leg). Rows made by a fuel or maintenance log are changed through fuel-logs or maintenance-logs, not transactions (LINKED).
- An error is final for that call: do not retry FORBIDDEN (the member's role or this connection cannot do it) or VALIDATION (fix the fields). At most 120 calls a minute.

Answer in the language the person writes. Show amounts like Rp 1.234.000.
```
