import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { expectNoSidewaysScroll, reconcilePath, watchErrors } from "./helpers";

// Reconcile on a computer (docs/02-DESIGN.md): entries | helper, one screen high. Only the entries
// list and the helper column scroll; the page itself does not, and no helper card is cut short.
const t = en.accounts.reconcile;

test("Reconcile on a computer: entries beside the helper, only the lists scroll", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "computer layout");
  const errors = watchErrors(page);
  await page.goto(await reconcilePath(page));
  const board = page.locator("[data-ux=desktop]:visible").filter({ has: page.locator("aside") });
  const aside = board.locator("aside");
  await expect(aside.getByText(t.dates, { exact: true })).toBeVisible();

  // the helper column sits to the right of the entries
  const asideBox = (await aside.boundingBox())!;
  const listBox = (await board.getByRole("heading", { name: t.listTitle }).boundingBox())!;
  expect(asideBox.x).toBeGreaterThan(listBox.x + listBox.width - 1);

  // the page is one screen high
  const pageScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(pageScroll).toBeLessThanOrEqual(1);
  await expectNoSidewaysScroll(page);

  // every card in the helper keeps its full height
  const cut = await aside.locator(":scope > *").evaluateAll((cards) =>
    cards.filter((card) => card.scrollHeight > card.clientHeight + 1).length,
  );
  expect(cut).toBe(0);
  expect(errors).toEqual([]);
});
