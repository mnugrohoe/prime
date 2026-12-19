import { expect, test, type Locator, type Page } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { reconcilePath, watchErrors } from "./helpers";

// Add, edit and delete one entry through the UI (owner 2026-12-10): the one end-to-end test that saves.
// It runs only with E2E_WRITE=1, against the development Supabase project and spreadsheet copy in
// .env.local (never production, docs/06-AGENTS.md §4), and only on a local server. The entry carries a
// marker in its description and is deleted in the test; afterEach then deletes any entry still carrying
// the prefix, which also runs when the test times out (a `finally` does not) and clears earlier runs' entries.
// On Reconcile because a save there once never reached the server: the list's background save took the
// page's sums (also under "transactions") for list pages and threw before sending (0.1.11).
const t = en.transactions;
const write = process.env.E2E_WRITE === "1";
const prefix = "e2e-crud-";

/** The entries on the page with the marker in their description, found through the list's search. */
async function rowsWith(page: Page, marker: string): Promise<Locator> {
  const board = page.locator("[data-ux=desktop]:visible").filter({ has: page.locator("#reconcile-dates") });
  await board.getByRole("searchbox", { name: t.filters.search }).fill(marker);
  return board.getByRole("row").filter({ hasText: marker });
}

/** Deletes every entry carrying the marker, through each row's menu. */
async function deleteAll(page: Page, marker: string) {
  const rows = await rowsWith(page, marker);
  // wait for the search's answer before counting: counting at once saw no rows and deleted nothing (2026-12-10).
  // No row in 30 s means the add never saved, so there is nothing to delete.
  await rows.first().waitFor({ timeout: 30_000 }).catch(() => {});
  for (let left = await rows.count(); left > 0; left = await rows.count()) {
    await rows.first().getByRole("button", { name: t.actions.menu }).click();
    await page.getByRole("menuitem", { name: t.actions.delete }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: en.common.delete }).click();
    await expect(page.getByText(t.deleted).first()).toBeVisible();
    await expect(rows).toHaveCount(left - 1);
  }
}

test.afterEach(async ({ page }, info) => {
  if (!write || info.project.name !== "desktop") return;
  // its own time: the test's may be spent
  info.setTimeout(info.timeout + 180_000);
  await page.goto(await reconcilePath(page));
  await deleteAll(page, prefix);
});

test("Reconcile: add, edit and delete an entry, each saved", async ({ page, baseURL }, info) => {
  test.skip(!write, "saves: run with E2E_WRITE=1 against the development project");
  test.skip(info.project.name !== "desktop", "one run is enough: both layouts call the same save");
  // a dev server compiles each page on first visit, and every save goes to Supabase and back
  test.setTimeout(300_000);
  expect(new URL(baseURL!).hostname, "writes only to a local server").toMatch(/^(localhost|127\.0\.0\.1)$/);

  const errors = watchErrors(page);
  const marker = `${prefix}${Date.now()}`;
  await page.goto(await reconcilePath(page));
  // the page's sums are loaded: the query that broke the background save is in the cache
  await expect(page.locator("#reconcile-dates:visible")).toBeVisible();

  // add: amount, description, the first category; the account is the page's
  // the toolbar's Add comes first; an empty list has a second one
  await page.getByRole("button", { name: t.add }).locator("visible=true").first().click();
  const form = page.getByRole("dialog", { name: t.add });
  await form.locator("#tx-amount").fill("12345");
  await form.locator("#tx-description").fill(marker);
  await form.locator("#tx-category").click();
  await page.getByRole("option").first().click();
  // link it to the first recurring bill, under More (the option after None)
  await form.getByRole("button", { name: t.moreFields }).click();
  await form.locator("#tx-recurring").click();
  await page.getByRole("option").nth(1).click();
  const bill = (await form.locator("#tx-recurring").innerText()).trim();
  expect(bill, "the development data has a recurring bill").not.toBe(en.common.none);
  await form.getByRole("button", { name: en.common.saveAs.entry, exact: true }).click();
  await expect(form).toBeHidden();
  await expect(page.getByText(t.saved).first()).toBeVisible();
  await expect(page.getByText(t.notSaved)).toHaveCount(0);

  const rows = await rowsWith(page, marker);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("12.345");

  // edit: a plain row saves in the background, the path that failed
  await page.waitForLoadState("networkidle"); // the search has answered
  await rows.first().click();
  const edit = page.getByRole("dialog", { name: t.edit });
  await edit.locator("#tx-amount").fill("67890");
  // the save is held back a little, to see the row while it runs
  await page.route("**/*", async (route) => {
    if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 3_000));
    await route.continue();
  });
  await edit.getByRole("button", { name: en.common.saveAs.entry, exact: true }).click();
  await expect(edit).toBeHidden();
  const saving = page.locator("tr[inert]:visible").filter({ hasText: marker });
  await expect(saving).toHaveAttribute("aria-busy", "true");
  await expect(saving).toHaveCount(0, { timeout: 30_000 });
  await page.unrouteAll({ behavior: "wait" });
  await expect(page.getByText(t.notSaved)).toHaveCount(0);
  // after the server's answer the list reads again and still shows the new amount
  await expect(rows.first()).toContainText("67.890");
  await page.reload();
  await expect(await rowsWith(page, marker)).toContainText("67.890");
  // the link came back from the server, and More is open to show it
  await (await rowsWith(page, marker)).first().click();
  await expect(page.getByRole("dialog", { name: t.edit }).locator("#tx-recurring")).toHaveText(bill);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: t.edit })).toBeHidden();

  // delete, through the row's menu
  await deleteAll(page, marker);
  await expect(await rowsWith(page, marker)).toHaveCount(0);
  expect(errors).toEqual([]);
});
