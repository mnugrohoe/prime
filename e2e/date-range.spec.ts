import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { expectNoSidewaysScroll, reconcilePath, watchErrors } from "./helpers";

// The shared date range field in a real browser (DESIGN.md §9). Its picking rules are in
// components/date-range-field.test.tsx; here: the popover on a computer, the drawer on a phone, both on
// screen, and no hydration error from the range in words. Nothing is saved: Apply only filters the list.
const text = en.common.dateRange;

test("Transactions: a month picked in the Period popover names the filter", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the phone filters sit in a sheet");
  const errors = watchErrors(page);
  await page.goto("/transactions");
  const period = page.locator("#filter-period:visible");
  await period.click();
  const dialog = page.getByRole("dialog", { name: text.dialog });
  await dialog.getByRole("tab", { name: text.month }).click();
  await dialog.getByRole("button", { name: "Nov 2026" }).click();
  await dialog.getByRole("button", { name: text.apply }).click();
  await expect(dialog).toBeHidden();
  await expect(period).toContainText("November 2026");
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test("Reconcile: the dates open in a drawer that fits the phone screen", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  const errors = watchErrors(page);
  await page.goto(await reconcilePath(page));
  await page.locator("#reconcile-dates:visible").click();
  const drawer = page.getByRole("dialog", { name: text.dialog });
  await expect(drawer.getByRole("tab", { name: text.month })).toBeVisible();
  // the whole drawer and its Apply button are on screen, not above or below it
  const box = await drawer.boundingBox();
  const apply = await drawer.getByRole("button", { name: text.apply }).boundingBox();
  const height = page.viewportSize()!.height;
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height + 1);
  expect(apply!.y + apply!.height).toBeLessThanOrEqual(height);
  // focus starts on the hint, so a stray Enter changes nothing
  await expect(drawer.getByText(text.hint)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});
