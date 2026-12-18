---
name: assistant-fallback
description: Use when changing the chat assistant's model fallback (Gemini), reading its fallback table, or deciding what to teach the dictionary so the model is called less. Covers the rules the model works under, the table that records why it was called, and the loop that shrinks AI use.
---

# 7. AI FALLBACK: the chat's model fallback

The dictionary reads a chat message first (`features/assistant/assistant.reader.ts`). A model is asked only when the dictionary cannot settle it, and only to READ the message. Code decides, asks and saves.

## Rules (all in code, none in a prompt the member can change)
1. `GEMINI_API_KEY` (server env only, never printed, never in the repo) or a gateway credential makes the model picker appear in the chat; each member's default is "Prime" (dictionary first, a model only for what it cannot read; see "Prime" below) and the other models offered come from the API's own list, so a new Gemini model needs no code change; `GEMINI_MODEL` only sets the model used when none is picked, `ASSISTANT_MODEL=off` switches it off for everyone; `ASSISTANT_MODEL_DAILY_CAP` (default 50 per member per day) limits calls.
2. The model gets the message, the member's own last six lines from the past thirty minutes (owner 2026-12-16), and the names of active accounts and non-group categories. Never a balance, older history, a bot reply, a user name or an email.
3. Its answer is JSON in a fixed shape (`modelReadingSchema`). Anything else is `invalid_json`. Its names are matched to the household's rows by code (`matchName`); an unknown or ambiguous name is a gap. An id it makes up is never used.
4. It never overrides what the dictionary already read, and a model-read entry never saves by itself: the category is asked with its guess first, one tap to accept.
5. **Delete from the chat (owner 2026-12-18, "bisa hapus transaksi"):** "hapus kopi" or "delete the last one" names one entry this conversation saved and asks "Delete …? This cannot be undone" with Delete (red) and Keep entry; only a tap on Delete, or a typed yes while that question is the last line, deletes it, through the transactions feature's own `deleteTransaction` (it checks the row, its logs and its transfer or split). It is code, not the model, that decides; an entry made by a log is refused, a transfer leg is refused, and the model is never asked. Nothing else the chat can do deletes. It has no other write tools. The tool list for any door (function calling now, an MCP server later) is `toolCatalog()` in `assistant.tools.ts`, read tools only.
6. A failure (timeout, error, bad JSON, capped) falls back to the plain "I cannot read that" reply. The chat never fails because of the model.

## Prime, the chat's own model ("Prime-a.b")
The default pick, and what Telegram uses. `assistant.version.ts` holds the version: **a** goes up when routing or a reply's shape changes, **b** when it learns new words or phrasings; each version gets a line here.
- **1.1** (2026-12-16): dictionary first, then a chain of models: `GEMINI_MODEL`, the other free Gemini models, the gateway last. A model that errors or times out is passed over for ten minutes (per server instance, in memory). With a gateway credential only, Prime is the gateway. `ASSISTANT_MODEL=off` turns every model off.
- **1.2** (2026-12-17): more ways to correct and to ask (what is left of a budget, where the money went, unpaid bills, what was just recorded, a savings account by its remarks); a typed category is taken more loosely; a model that could not be reached is not asked a second time for the same message.
- **1.3** (2026-12-18): a confidence score (typed amount, category, account, date, known words) shown as "Prime-1.3 n%" with its steps; under 80% the model is asked, except when the amount is the only gap (it cannot supply one); a category classifier (naive Bayes over the household's own entries) guesses what the words and past entries do not; the typing pattern (`CAT AMT ACC`, no word kept) takes points off an entry that carries a question or reads as two kinds; an "Ask AI instead" bypass; the reply shows which read tools ran; income entries are marked in a list. Routing is unchanged, so this stays 1.x.

## Providers
- **Gemini direct** (`GEMINI_API_KEY`): the picker lists the models the key can use.
- **Vercel AI Gateway** (`AI_GATEWAY_API_KEY`, or on Vercel the deployment's own `VERCEL_OIDC_TOKEN` with no key): the picker also lists models from Google, Anthropic and OpenAI as `gw:provider/model`. It is also the automatic fallback: when the picked Gemini model errors or times out, the same reading is tried once through `AI_GATEWAY_MODEL` (default `google/gemini-3-flash`). A bad answer or a capped member is not retried.
- Costs and budgets for the gateway are on Vercel; the per-member daily cap here still counts every call.

## The table: why the model was called (`assistant_fallbacks`, migration 0010)
One row per call: `reason` (`no_route` = could not tell it was an entry, `category_none` = amount read but no category known), `outcome`, which fields the model `filled`, the ids it was matched to, the member's `verdict` (`accepted` / `chose_other`), the model id, latency and tokens. No message text, no amounts (Q123, Q124, Q125). `/chat/review` shows it per reason.

## Answer mode (Q127)
When no route fits and a model is picked, `assistant.answer.ts` asks the model for a plan (which read tools, plus a developer note: `gap` and `dictionary_tools`), runs the tools, then asks it to write the answer from the results alone. The note never reaches the chat; `recordFallbacks` keeps it. Read tools only; never a write.

## The loop that reduces AI use
1. Open `/chat/review` (Developer) and read "Why the model was asked". Take the reason with the most calls.
2. For `category_none` with accepted guesses: add the word as a category keyword (the Add as keyword button on a missed phrase, or the category's keywords). For `no_route`: find the sentence shape in the Developer's own chat and add a pattern to `assistant.reader.ts`.
3. Add a case to `assistant.human.test.ts` first, then the rule. Run `pnpm exec vitest run features/assistant`.
4. Watch the reason's call count fall. A reason that stays high with few accepted guesses means the model is not helping there: switch that reason off rather than keep paying for it.

Never read production chats or point this at the production database without the owner's word (docs/06-AGENTS.md §5).

## Review log: how far the chat has been read
Start a review from the last row here, not from the beginning: `node scripts/chat-read.mjs <envfile> --since=<read up to>` (read-only, digits masked, `--members` adds other members' text). After a review, add a row with the time the script prints. No message text in this table. Production only when the owner asks.

| Reviewed | Database | Read up to (UTC) | Messages then | Found | Done |
|---|---|---|---|---|---|
| 2026-12-16 | development | 2026-12-15T17:43:35.652Z | 237 | Mostly Developer testing. Account asked far more often than category; model gateway calls all failed | See the improvements below |
| 2026-12-16 | production | 2026-12-16T05:25:50.550Z | 21 (one Member) | All 5 model calls failed; transfers, spending per account, adding two accounts and listing a category not understood | See the improvements below |

| 2026-12-16 (after 0.1.19) | production | 2026-12-16T10:58:53.961Z | 10 new | Model calls: `gemini-flash-lite-latest` 503 (busy), `gemini-flash-latest` timeout, gateway 403 (free credit needs a card in Vercel). "sisa dana fashion" got "no data": the model was not told the category names. Sent messages showed only with the reply | Both fixed in 0.1.20 |

### Improvements made from these reviews
- A failed model call keeps its status and message (`app_logs`, context `chat.model`); three failures in five minutes pause the model.
- Transfers between own accounts are read and saved as both legs.
- The model gets the member's previous line (owner 2026-12-16, Q129); short follow-ups and "why / compare" questions work.
- Defaults from the household's own data: the writer's account, most used accounts, the past entry with the same words.
- Amounts in words, account spending, adding two balances, the latest entries, one wrong letter in a question word.

### Still open
- Why the model calls fail: read `app_logs` (context `chat.model`) after the next production deploy.
- A transfer between two currencies still needs the form.
- No general Indonesian word list: a typo is guessed only against the household's own words (`assistant.spell.ts`).
- A correction cannot change a transfer, and amounts written as words are not masked in another member's export.
