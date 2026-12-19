import { expect, test } from "@playwright/test";

// An account row's last line can be long ("Limit left … · installments open …"). It has to be cut off inside the
// row, never widen it past the screen (the list is the first view on a phone since 2026-12-18). The line is made long in the page, so no data is saved and
// the test does not need a card with open installments.
test("a long last line keeps the account rows inside the screen", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the list is the phone's first view");
  await page.goto("/accounts");
  const card = page.locator("li a[href*='/accounts/']").first();
  await expect(card).toBeVisible();
  await card.locator("span.truncate").last().evaluate((line) => {
    line.textContent = "Limit left Rp 12.345.678 · Installments open Rp 12.345.678 ".repeat(3);
  });
  const { width } = (await card.boundingBox())!;
  expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
});
