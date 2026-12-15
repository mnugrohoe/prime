# HANDOVER: checks still to run

**Before running anything below, ask the owner whether this session may run the full checks** (owner, 2026-12-15). This PC has crashed under heavy commands: run one at a time, never the whole e2e suite.

## Open after R2.7 (2026-12-15, version 0.1.15, branch `claude`)

Quick checks passed: Vitest for `dashboard`, `reminders`, `notifications`, the manifests and `lib/i18n`; `tsc --noEmit`; ESLint on the changed files. **R2.7 has not been opened in a browser.**

Full checks, in this order:

1. `pnpm test` (on 2026-12-15 three `date-range-field` tests failed in the full run under load and passed alone: `pnpm exec vitest run components/date-range-field --testTimeout=30000`).
2. `pnpm lint` (over 10 minutes on this PC).
3. `pnpm test:e2e e2e/notifications.spec.ts`, then `pnpm test:e2e e2e/home-entry.spec.ts`.
4. By eye, phone and desktop, light and dark, on development data with a bill due within 3 days (run `/api/cron/midnight` first, so it has a reminder row): Home's Needs attention shows Done and the unread dot; Notifications shows Overdue, Today and This week; a tap on the name opens the bill or card and clears the dot; Done removes the item for every member; `/design/system` shows the grouped list. Budgets sit under their own heading.
5. The `DESIGN.md` §10 check on Home and Notifications.

## Open after R2.5 (2026-12-15)

Quick checks passed (Vitest for the touched features and `lib/push`, `tsc`, ESLint on changed files). **No push has reached a real device**, and the pages were not opened in a browser.

- `pnpm build` once (new dependency `web-push` on the server, new `headers()` in `next.config.ts`).
- On Android: install Prime, Settings → Alerts, turn on "Push on this phone", then Settings → Developer → Send test push. Tap the notice: it opens Notifications.
- Block notifications for the site, send again: the row leaves `push_subscriptions` once the push service rejects it.
- From another browser, lock a test login and request an unlock: the Admin's phone gets the push, with no name on the lock screen.

## Open after the session manager (2026-12-15)

Quick checks passed; a throwaway test on development covered start, list, revoke (with its push row) and prune. **Not opened in a browser.**

- Settings → Security marks the current browser "This device", with browser and system named.
- Members: an Admin sees each member's devices and can sign one out; the open sheet updates.
- Log out, sign in again: the old row is gone from the list.
- After deploy to production only: city and country appear (Vercel headers).
- `pnpm test:e2e` uses the new session row in `e2e/global-setup.ts`.

## Before `master`

- **First, sign-in on development** (not yet tried; if it fails after deploy, nobody can get in): sign in on two browsers, both show under Settings → Security, sign one out, and its next click lands on the login page.
- A push subscription made before 0007 has no session, so logging out keeps it. Development only; turning push off and on again fixes it.

- Apply migrations 0006 and 0007 to production **before** the push: without 0007 nobody can sign in, without 0006 card reminders fail.
- Tell the household: everyone signs in once more after the update. Make sure the Admin knows their password first.
- Put `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` on Vercel production, or push stays off there.
