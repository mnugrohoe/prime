# 21 · The MCP door (C8, Q127, Q128)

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
- Read (always): `get_balances`, `get_spending`, `get_budget_left`, `get_bills_due`, `get_todos` (the assistant's summaries) and `list_resources`, `describe_resource`, `query`, `get_item` over the REST API's resources (transactions, transfers, splits, accounts, categories, analytics-accounts, budgets, recurring, debts, exchange-rates).
- Write (only with write access, otherwise they do not exist): `create_item`, `update_item`, `delete_item`. Each resource keeps its own role rules; a delete is a real delete and its description says so. Writes by a key land in `api_requests`; all of them in the change log (source "api").

## OAuth 2 (MCP authorization spec 2025-06-18 / 2026-07-28)
Authorization code with PKCE **S256 only**; public clients (no secret); refresh tokens rotated on every use; a replayed code or refresh token revokes the whole grant (family). Only SHA-256 hashes are stored (migration 0013). Access token 1 hour, refresh 30 days, code 5 minutes.

| Endpoint | Path |
|---|---|
| Protected resource metadata (RFC 9728) | `/.well-known/oauth-protected-resource` and `…/api/mcp` |
| Authorization server metadata (RFC 8414) | `/.well-known/oauth-authorization-server` |
| Dynamic client registration (RFC 7591) | `POST /api/oauth/register` |
| Authorize + consent page | `/oauth/authorize` (Developer, signed in) |
| Token | `POST /api/oauth/token` |

Rules kept in code (`mcp.oauth.rules.ts`, tested): redirect addresses are https, or http on localhost, no fragment, and must match a registered one **exactly**; a self-registered client is shown as "not verified"; **write is a separate switch, off by default**; the `resource` (RFC 8707) must be this server's `/api/mcp`; `iss` is returned (RFC 9207). The issuer is never taken from the request: `APP_URL`, else `VERCEL_PROJECT_PRODUCTION_URL`, else `http://localhost:3000` in development. Settings → API keys lists connected apps (Developer) with Disconnect, which cuts a grant at once.

Not built: Client ID Metadata Documents (the newest spec prefers them; dynamic registration is kept for older clients), a scope per resource, a per-grant rate limit in the database.

## What is verified, and what is not
Verified on localhost (development database) with the MCP SDK's own OAuth client and a real browser: discovery, registration, consent, PKCE exchange, tools over OAuth (read grant: 9 tools; write grant: 12), refresh rotation, replay revoking the family, a used code refused, an unregistered redirect address and PKCE `plain` refused, Disconnect cutting a token. **Not verified:** claude.ai, ChatGPT and the Gemini app. They connect from the internet, so they need a public HTTPS address (a deploy, the owner's call) and their own custom-connector support; whether the consumer Gemini app accepts a custom MCP server is unknown.
