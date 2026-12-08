import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { expectNoSidewaysScroll, reconcilePath, watchErrors } from "./helpers";

// Reconcile on a computer (audit 011, owner 2026-12-08): the reconcile row (statement period, statement
// balance, book balance) across the width, then the entries in the Transactions table, one screen high.
// Only the table scrolls; the page itself does not.
const t = en.accounts.reconcile;

test("Reconcile on a computer: the row above the entries, only the table scrolls", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "computer layout");
  const errors = watchErrors(page);
  await page.goto(await reconcilePath(page));
  const board = page.locator("[data-ux=desktop]:visible").filter({ has: page.locator("#reconcile-dates") });
  await expect(board.getByText(t.dates, { exact: true })).toBeVisible();
  await expect(board.getByText(t.real, { exact: true })).toBeVisible();
  await expect(board.getByText(t.summary, { exact: true })).toBeVisible();

  // the three fields share one row
  const dates = (await board.getByText(t.dates, { exact: true }).boundingBox())!;
  const book = (await board.getByText(t.summary, { exact: true }).boundingBox())!;
  expect(Math.abs(dates.y - book.y)).toBeLessThan(8);

  // the entries (their search, then the table or the empty state) sit under the row; a reconcile page has no Import
  const search = (await board.getByRole("searchbox").boundingBox())!;
  expect(search.y).toBeGreaterThan(dates.y);
  await expect(board.getByRole("button", { name: en.transactions.import.open, exact: true })).toHaveCount(0);

  // the page is one screen high
  const pageScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(pageScroll).toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});
