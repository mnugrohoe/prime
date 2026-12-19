import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { expectNoSidewaysScroll, watchErrors } from "./helpers";

// The notifications page (owner 2026-12-09): reached from Home's See all, a nav by category with counts,
// each tab its own list. Reads only.
const t = en.notifications;

test("Notifications: Home's See all opens it, and each category tab shows its list", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/dashboard");
  await page.locator('a[href$="/notifications"]').filter({ hasText: en.dashboard.seeAll }).click();
  await expect(page.getByRole("heading", { level: 1, name: t.title })).toBeVisible();
  const nav = page.getByRole("tablist", { name: t.nav });
  await expect(nav.getByRole("tab", { name: new RegExp(`^(\\d+\\s)?${t.categories.all}`) })).toHaveAttribute("aria-selected", "true");
  for (const tab of await nav.getByRole("tab").all()) {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toBeVisible();
  }
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});
