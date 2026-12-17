---
name: prime-api
description: Use Prime's REST API (/api/v1) to read or change the household's money data with an API key — transactions, transfers, splits, accounts, categories, analytics accounts, budgets, bills (recurring), debts, exchange rates, vehicles and other assets, fuel, maintenance, vendors, important dates and reminders, one item or up to 200 at a time, lists with filters. Use when asked to log expenses, import or fix rows, read balances or spending, or script anything against a Prime deployment.
---

# Prime REST API

Prime is a household finance app. Its REST API runs the app's own server actions as the user who made the key, so every rule of the screens applies. Full reference: `docs/18-REST-API.md`. Machine-readable description: `GET /api/v1/openapi.json` (no key needed). Read it when a field is unclear.

## Before you start
- **Key:** the user makes one in Prime → Settings → API keys. It looks like `prime_` and 40 letters and digits. Never print it, log it, commit it or put it in a URL: read it from an environment variable (for example `PRIME_KEY`) or a file the user names.
- **Base URL:** the deployment, for example `https://primehome-app.vercel.app/api/v1`. The development server is `http://localhost:3000/api/v1`.
- **Check the key first:** `GET /me` returns the user, the key's role (MEMBER, ADMIN, DEVELOPER), its access (`read` or `write`) and `expiresAt`. A read key gets 403 on any write.
- **Production data is real money.** Do not write test or dummy rows to production. Try writes on a development deployment, and on production write only what the user asked for.

## Requests
```http
GET /api/v1/transactions?from=2026-12-01&to=2026-12-31&account=<appId>&q=grab&limit=200
Authorization: Bearer <key>
```
- Writes send `Content-Type: application/json` and a body of at most 1 MB.
- Answers are `{ "data", "meta" }` or `{ "error": { "code", "message", "details" } }`. Act on `error.code`. `details.fields` gives errors by field, and `details.index` names the bad row of a bulk create.
- Ids are `appId` (UUID v7). Links are `categoryAppId`, `accountAppId`, `analyticsAccountAppId`, `recurringAppId` and `debtAppId`. Dates are `yyyy-MM-dd`.
- **Rate limit:** 120 requests a minute per key. On 429, wait `Retry-After` seconds. Prefer bulk requests to loops.

## Getting ids
Look up ids by name before writing. Do not guess them.
- `GET /accounts?active=true`: `appId`, `name`, `currency`, `type`, `balance`.
- `GET /categories?active=true`: `appId`, `name`, `type` (INCOME, EXPENSE, TRANSFER_OUT, TRANSFER_IN, …) and `keywords`. Use the keywords to pick a category from a description.
- `GET /analytics-accounts`, `GET /recurring`, `GET /debts` for the optional links.

## Common tasks
**Log one expense or income:**
```json
POST /transactions
{ "date": "2026-12-07", "person": "Bersama", "categoryAppId": "…", "accountAppId": "…", "amount": 25000, "description": "Coffee" }
```
- The type follows the category, and the currency follows the account. `amount` is always positive.
- `person` is one of Suami, Istri, Kids, Bersama. Use the person the user names; otherwise Bersama.

**Log many at once:** POST an array of up to 200 of the same objects. All or none: if one row is bad, nothing is saved and `details.index` says which row. Fix that row and send them all again.

**Move money between accounts:** use `POST /transfers`, never two plain rows.
```json
{
  "date": "2026-12-07",
  "person": "Bersama",
  "outCategoryAppId": "<Transfer Out>",
  "inCategoryAppId": "<Transfer In>",
  "from": [{ "accountAppId": "…", "amount": 500000 }],
  "to": [{ "accountAppId": "…", "amount": 500000 }],
  "fees": []
}
```
- In one currency, both sides must add up to the same amount.
- Across two currencies, the transfer goes one account to one, each side with its real amount.
- A fee is `{ "accountAppId", "amount", "categoryAppId" }` with an expense category.

**One purchase over several categories:** `POST /splits` with `{ date, person, description, lines: [{ categoryAppId, accountAppId, amount }] }`, 2 to 20 lines.

**Fix rows:**
- `PATCH /transactions/{appId}` with only the fields that change.
- For many rows, `PATCH /transactions` with an array of `{ "appId", …fields }`. The answer reports each row; status 207 means some rows failed.

**Delete:**
- `DELETE /transactions/{appId}`, or `DELETE /transactions?ids=a,b,c` for many (up to 200).
- Deleting one leg of a transfer or split deletes the whole group. Say so before you do it.
- LINKED means a fuel or maintenance log made the row: change it in `/fuel-logs` or `/maintenance-logs`.

**Read spending or balances:**
- `GET /transactions` with `from`, `to`, `category`, `account`, `person` and their `not…` forms. Lists are comma separated. The filters also include `q` (text), `min` and `max`.
- The list is newest first. Follow `meta.cursor` until it is null.
- For balances, `GET /accounts`.

**Other resources:**
- `/budgets`: `categoryAppId`, `amountIdr` (monthly), `startDate`, `endDate`.
- `/recurring`: bills.
- `/debts`
- `/exchange-rates`: Admin only to write.
- `POST /sync {}`: Admin only; runs the Google Sheets sync.
- `/assets` (vehicles have `"type": "VEHICLE"`), `/vendors`, `/fuel-types`.
- `/fuel-logs`: `assetAppId`, `date`, `odometerKm`, `fuelTypeAppId`, `pricePerLiter`, `totalCost` or `liters`, `accountAppId` (IDR). It makes its own expense: do not add one to `/transactions`.
- `/maintenance-rules` and `/maintenance-logs`: a log with a `costIdr` makes its own expense too.
- `/important-dates`, and `/reminders` (PATCH `{ "status": "DONE" }` or `{ "read": true }`).

## Rules that save mistakes
- An account is never deleted: `PATCH /accounts/{appId}` with `{ "active": false }`. Categories and analytics accounts can be deactivated the same way.
- The fixed categories (transfers, opening balance, adjustments) keep their name and type.
- A category is never deleted: archive it with `PATCH /categories/{appId}` and `{ "active": false }`.
- To pick a category, read its `remarks` (what it is for) and `keywords`. Never pick a group (a category other categories have as `parentAppId`): the API answers 422 `group`. Filtering `/transactions?category=` by a group includes its children. `docs/19-CATEGORIES.md` lists the set.
- `openingBalance` on `POST /accounts` adds the opening row. Do not add one by hand as well.
- Before a bulk write, show the user what you will send (counts, totals, a few rows) and confirm. Afterwards, report what the answer says was done.
- On VALIDATION, read `details.fields`, fix the input and retry once. Do not loop.
