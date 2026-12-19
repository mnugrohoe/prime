---
name: assistant-fallback
description: Use when changing the chat assistant's reading (dictionary, typing pattern, classifier, confidence) or its model fallback (Gemini), reading its fallback table, or deciding what to teach the dictionary so the model is called less. Covers the rules the model works under, the table that records why it was called, and the loop that shrinks AI use.
---

# 7. AI FALLBACK: how the chat reads, and when it asks a model

Code reads first, a model only when code is not sure, and a model only READS or WRITES an answer from read tools. Code decides, asks and saves.

## How a message is read (`features/assistant`)
1. **Dictionary** (`assistant.reader.ts`): routes the message to a tool, an entry, small talk, a transfer or nothing, and reads amount, category, account and date.
2. **Typing pattern** (`assistant.shape.ts`): each word becomes a class (`CAT AMT ACC`, `ASK ACC`, `WHY W`), no word and no figure kept. A mix of kinds (a question word beside an amount, a lookup and a buying word together, one message read as two routes) takes points off the score.
3. **Past entries and the classifier** (`assistant.classify.ts`): the household's own earlier entries with the same words, then a logistic regression's guess of the category from the words and the amount (typo tolerant, needs 20 entries and 2 per category). See "The classifier" below.
4. **Confidence** (`assistant.confidence.ts`): the score in points per step (amount, category, account, date, known words, pattern), shown as "Prime-1.3 n%" with a dropdown of the steps. Under 80% (`CONFIDENCE_MIN`) the model is asked too, except when the amount is the only gap: a model cannot supply an amount nobody typed.
5. **Model** (below), then the reply: a save with Undo, or the one missing field asked.

**The order.** A message goes to the first rule that fits (a payment of a named bill or debt, a to-do, small talk, an entry, a question); the rules are not scored against each other. Inside an entry, accounts and categories are scored and the best wins; a tie is asked. The percentage is added up afterwards and picks nothing.

### Links (`assistant.links.ts`, owner 2026-12-19)
An entry belongs to at most one bill, one debt and one analytics label; each of those has many entries. Read before the dictionary, from the household's own names:
- **Bill:** a paying word and the bill's name ("pay Parkee", "payParkee"). Its category and account fill the entry, and the debt it pays is linked too. The amount is taken without asking only when the name is written in full, the bill is fixed and it is still due; otherwise it is asked with the bill's amount offered. A question or a reminder ("udah bayar parkee belum?") is never a payment.
- **Debt:** a word for it and its name ("bayar cicilan BTN 3jt"), under the repayment category.
- **Label:** its mark and name ("semen 200rb #renovasi"), or its whole name written in the message ("jajan adek es krim 10rb"). A single word of the name is only a word.
- **Automatic, from past entries** (owner 2026-12-19, `recallLinks` in `assistant.history.ts`): when two or more earlier entries with the same words were all tied to the same bill, debt or label, a new one is tied to it too, and the reply says so. A bill or a debt also has to cost between half and twice what they did, because a bill's payment marks its period paid and a small purchase at the same shop must not become one. Measured in time order: a bill was linked right 77 of 78 times on production and 46 of 47 on development (one wrong link each), a debt 5 of 5 on both. Labels hardly ever repeat the same words (1 case on production), so they depend on the name being written.
- **A saved entry:** "link ke parkee", "link kopi ke #renovasi", "unlink". An automatic link that is wrong is taken off with "unlink".

Not done: a fuel fill-up or a service (those start from their own form and write the entry themselves). An entry holds one label (owner 2026-12-19: no several labels).

### The classifier (`assistant.classify.ts`)
Measured 2026-12-19, read-only, in time order: trained on earlier entries, tested on later ones (production 504 entries, development 351).

| | Right, production | Claimed | Off by (ECE) | Right, development |
|---|---|---|---|---|
| Naive Bayes (before) | 64.1% | 83.8% | 20.3% | 82.9% |
| Words only | 67.9% | 71.2% | 5.4% | 87.5% |
| Words and amount (now) | 70.0% | 71.7% | 3.9% | 87.5% |

- The dictionary, when it names one category, is right 91.5% (production) and 98.4% (development); the keywords were partly made from these same entries, so those two are flattering.
- Where the dictionary names none or several (188 of 504 on production) the classifier is right 45.7%, and the right one is in its first five 71.8% of the time. No threshold there reached 95%, so **a guess is always asked, never saved by itself**.
- The past entry with the same words (`assistant.history.ts`), by how many past entries agree, production then development: one entry right 90.1% and 97.9%, two 95.7% and 98.0%, three 97.0% and 100%, four or more 97.8% and 98.6%. So the category is taken without asking only from **two or more** agreeing entries (97.3% and 98.6%, 78% of the cases that have a past entry on production); with one, the classifier's guess and the next best are asked, one tap (owner 2026-12-19).

The member can also press **Ask AI instead** on the last answer to skip the dictionary once. Each reply keeps its meta (score, steps, model that read it, read tools that ran, pattern) for the dropdowns under it.

## Rules (all in code, none in a prompt the member can change)
1. `GEMINI_API_KEY` (server env only, never printed, never in the repo) or a gateway credential makes the model picker appear in the chat; each member's default is "Prime". The other models come from the API's own list, so a new Gemini model needs no code change. `GEMINI_MODEL` sets the model used when none is picked; `ASSISTANT_MODEL=off` switches it off for everyone; `ASSISTANT_MODEL_DAILY_CAP` (default 50 per member per day) limits calls. The cap is reserved before a call by a row in `assistant_fallbacks` marked `model = 'reserved'` (the table's `reason` check refuses any other new reason).
2. The model gets the message, the member's own last six lines from the past thirty minutes (Q129), and the names of active accounts and non-group categories. Never a balance, older history, a bot reply, a user name or an email.
3. Its answer is JSON in a fixed shape (`modelReadingSchema`); anything else is `invalid_json`. Its names are matched to the household's rows by code (`matchName`); an unknown or ambiguous name is a gap. An id it makes up is never used.
4. It never overrides what the dictionary already read, and a model-read entry never saves by itself: the category is asked with its guess first, one tap to accept.
5. **Delete from the chat (owner 2026-12-18):** "hapus kopi" or "delete the last one" names one entry this conversation saved and asks "Delete …? This cannot be undone" with Delete (red) and Keep entry. Only a tap on Delete, or a typed yes while that question is the last line, deletes it, through the transactions feature's own `deleteTransaction`. Code decides, the model is never asked; an entry made by a log and a transfer leg are refused. Nothing else the chat can do deletes, and it has no other write tool.
6. A failure (timeout, error, bad JSON, capped) falls back to the plain "I cannot read that" reply. The chat never fails because of the model. When the member pressed **Ask AI instead**, a model that gave nothing is said so (`model_unreachable`, `model_capped`, `model_off`, `model_unread`), never the dictionary's answer again.
7. **The model does no arithmetic and fills no gap.** A written answer uses only the totals, changes and averages the read tools return; a tool that found nothing reaches the writer as `notAvailable` so the answer says "no data for October" instead of guessing; answers open with the point, then short bullets or a table (the chat folds a long one behind "Read the full answer").

## Tools (`assistant.tools.ts`)
One list, `assistantTools`, read by the model's function calling, the in-app chat and the MCP door ([21 MCP DOOR](21-MCP-DOOR.md)); `toolCatalog()` leaves out any tool that writes. Read tools: `get_balances`, `get_spending`, `recent_transactions` (filters: category, account, period, `min_amount`, `max_amount`, `kind`; income comes marked), `compare_spending` (two periods side by side), `get_cashflow` (income against spending by month), `get_budget_left`, `get_bills_due`, `get_todos`. A new tool goes here once, with a test in `assistant.rules*.test.ts`, and nothing else is needed for a door to get it.

## Prime, the chat's own model ("Prime-a.b")
The default pick, and what Telegram uses. `assistant.version.ts` holds the version: **a** goes up when routing or a reply's shape changes, **b** when it learns new words or phrasings; each version gets a line here.
- **1.1** (2026-12-16): dictionary first, then a chain of models: `GEMINI_MODEL`, the other free Gemini models, the gateway last. A model that errors or times out is passed over for ten minutes (per server instance, in memory). With a gateway credential only, Prime is the gateway.
- **1.2** (2026-12-17): more ways to correct and to ask (what is left of a budget, where the money went, unpaid bills, what was just recorded, a savings account by its remarks); a typed category is taken more loosely; a model that could not be reached is not asked a second time for the same message.
- **1.3** (2026-12-18): the confidence score and its steps; the model asked under 80% (never for a missing amount); the category classifier; the typing pattern; Ask AI instead; which read tools ran; `compare_spending`, `get_cashflow` and amount filters; plainer written answers. Routing is unchanged, so this stays 1.x.

## Providers
- **Gemini direct** (`GEMINI_API_KEY`): the picker lists the models the key can use.
- **Vercel AI Gateway** (`AI_GATEWAY_API_KEY`, or on Vercel the deployment's own `VERCEL_OIDC_TOKEN`): the picker also lists models from Google, Anthropic and OpenAI as `gw:provider/model`. It is also the automatic fallback: when the picked Gemini model errors or times out, the same reading is tried once through `AI_GATEWAY_MODEL` (default `google/gemini-3-flash`). A bad answer or a capped member is not retried. Its free credit needs a card in the Vercel dashboard, or it answers HTTP 403.
- Costs and budgets for the gateway are on Vercel; the per-member daily cap here still counts every call.

## The table: why the model was called (`assistant_fallbacks`, migration 0010)
One row per call: `reason` (`no_route` = could not tell it was an entry, `category_none` = amount read but no category known, `partial_route` = read, but under 80% sure or a question that asks for more than a figure), `outcome`, which fields the model `filled`, the ids it was matched to, the member's `verdict` (`accepted` / `chose_other`), the model id, latency and tokens. No message text, no amounts (Q123, Q124, Q125). `/chat/review` shows it per reason, and a Developer can open another member's room read only (`/chat/room/<id>`); its numbers are shown for now (owner 2026-12-18, to see where and when an error happened): `MASK_ROOM_NUMBERS` in `chat.mask.ts` brings the masking of Q123 back.

## Answer mode (Q127)
When no route fits and a model is picked, `assistant.answer.ts` asks the model for a plan (which read tools, plus a developer note: `gap` and `dictionary_tools`), runs the tools, then asks it to write the answer from the results alone. The note never reaches the chat; `recordFallbacks` keeps it. Read tools only.

## The loop that reduces AI use
1. Open `/chat/review` (Developer) and read "Why the model was asked". Take the reason with the most calls.
2. For `category_none` with accepted guesses: add the word as a category keyword. For `no_route`: find the sentence shape in the Developer's own chat and add a pattern to `assistant.reader.ts`. For a shape that is often unsure, look at its pattern line in the reply's steps.
3. Add a case to `assistant.human.test.ts` first, then the rule. Run `pnpm exec vitest run features/assistant`. A question with one right answer goes into `assistant.benchmark.test.ts` (strict: a missing figure is stated as missing, never smoothed).
4. Watch the reason's call count fall. A reason that stays high with few accepted guesses means the model is not helping there: switch that reason off rather than keep paying for it.

Never read production chats or point this at the production database without the owner's word ([6 AGENTS](06-AGENTS.md) §4).

## Review log: how far the chat has been read
Start a review from the last row, not from the beginning: `node scripts/chat-read.mjs <envfile> --since=<read up to>` (read-only, digits masked unless `--numbers`, `--members` adds other members' text; each line carries its time). After a review, add a row with the time the script prints. No message text in this table. Production only when the owner asks.

| Reviewed | Database | Read up to (UTC) | Messages then | Found | Done |
|---|---|---|---|---|---|
| 2026-12-16 | development | 2026-12-15T17:43:35.652Z | 237 | Mostly Developer testing. Account asked far more often than category; model gateway calls all failed | Improvements below |
| 2026-12-16 | production | 2026-12-16T05:25:50.550Z | 21 (one Member) | All 5 model calls failed; transfers, spending per account, adding two accounts and listing a category not understood | Improvements below |
| 2026-12-16 (after 0.1.19) | production | 2026-12-16T10:58:53.961Z | 10 new | `gemini-flash-lite-latest` 503, `gemini-flash-latest` timeout, gateway 403. "sisa dana fashion" got "no data": the model was not told the category names | Fixed in 0.1.20 |
| 2026-12-18 | development and production | 2026-12-18T06:13:01.747Z | 149 and 10 member lines | 33 and 9 distinct typing patterns. The model calls still failed (gateway 403, Gemini 503 and timeouts); production hit the daily cap three times | Pattern, classifier, tools and answer rules in 1.3; the gateway credit is the owner's |

| 2026-12-19 | development and production | 2026-12-19T08:16:12.213Z and 2026-12-19T02:43:16.361Z | 47 and 10 messages | All 7 production model calls that ran failed (gateway 403, Gemini 503 and timeouts), 1 more was capped; on development 4 of 7 worked | Links and the new classifier; the gateway card is still the owner's |

### Improvements made from these reviews
- A failed model call keeps its status and message (`app_logs`, context `chat.model`); three failures in five minutes pause the model.
- Transfers between own accounts are read and saved as both legs.
- The model gets the member's previous line (Q129); short follow-ups and "why / compare" questions work.
- Defaults from the household's own data: the writer's account, most used accounts, the past entry with the same words, the classifier's guess.
- Amounts in words, account spending, adding two balances, the latest entries, one wrong letter in a question word.
- The cap reservation used a reason the table refuses, so every model call failed closed; it is marked by model now (1.3).

### Still open
- The model calls fail for the provider's reasons: add a card to the Vercel AI Gateway, and watch `app_logs` (context `chat.model`) for Gemini's 503s and timeouts.
- A transfer between two currencies still needs the form.
- No general Indonesian word list: a typo is guessed only against the household's own words (`assistant.spell.ts`).
- A correction cannot change a transfer, and amounts written as words are not masked in another member's export.
- The account is still read by the dictionary and the last entry with the same words, not by a classifier; the same measurement would tell if one helps.
