# Migrations by meaning

Prisma applies the folders here in number order and records each one, by name and checksum, in `_prisma_migrations`. **Never rename, edit, split or merge a folder that has been applied**: every database that ran it would report a broken history. To change something, add the next number.

State on 2026-12-16: `0000` to `0014` are applied to development and production.

## The starting schema

| Migration | What it does |
|---|---|
| `0000_baseline` | Every table that existed when Prisma took over (users, the `data_<tab>` tables, reminders, logs and so on) |
| `0001_prisma_migrations_rls` | Row security on Prisma's own history table |

## Saving and history

| Migration | What it does |
|---|---|
| `0002_write_queue` | Each save is written to a journal first and replayed if applying it fails (`write_claim`) |
| `0005_change_log` | A trigger records every create, update and delete of a data row, with who did it (`log_change`) |

## Money features

| Migration | What it does |
|---|---|
| `0003_recurring_auto_pay` | Bills the midnight job pays by itself |
| `0004_category_icon` | An icon for each category |
| `0006_card_reminders` | Credit card due dates become a reminder source |

## Signing in and access

| Migration | What it does |
|---|---|
| `0007_sessions` | One row per signed-in device, so a device can be signed out |
| `0013_oauth` | Another AI app signs a member in to the MCP server with OAuth |
| `0014_function_grants` | Closes `write_claim` and `log_change` to the browser roles |

## Chat and assistant

| Migration | What it does |
|---|---|
| `0008_chat` | Chat messages, sealed before they are stored |
| `0009_chat_events` | One row per bot reply or correction, with no text or amounts |
| `0010_assistant_fallbacks` | Why a model was asked, what came of it and what it cost |
| `0011_telegram` | Telegram chat links, one-time codes and handled updates |
| `0012_fallback_gap` | Why the dictionary could not answer on its own |

## Where the new household tables are

Assets, maintenance, fuel, vendors, important dates and to-dos needed no migration of their own: their tables are in the baseline, and `sheets.mts setup` creates their spreadsheet tabs.
