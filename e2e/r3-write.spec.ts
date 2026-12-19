import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { expectNoSidewaysScroll, watchErrors } from "./helpers";

// R3 and R4.1, saving: a vehicle with a reminder date, a fill-up and its expense, the vehicle page and an
// important date. It runs only with E2E_WRITE=1, against the development project in .env.local (never
// production, docs/06-AGENTS.md §4). The rows it leaves are named `e2e-w-*`; assets are never deleted.
test.skip(process.env.E2E_WRITE !== "1", "saves: run with E2E_WRITE=1 against the development project");

test("a vehicle, its fill-up, expense, detail page and dates", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "one layout is enough for saving");
  test.setTimeout(1_500_000);
  // a step that no longer matches the page fails in a minute, not at the end of the 25-minute test
  page.setDefaultTimeout(60_000);
  const errors = watchErrors(page);
  const tag = `e2e-w-${Date.now()}`;
  // the app capitalises the first letter of a description
  const mine = new RegExp(tag, "i");
  const dialog = () => page.getByRole("dialog").last();
  const save = async () => {
    // each form names its button for what it saves ("Save entry", "Save asset", "Save date"…)
    await dialog().getByRole("button", { name: /^Save\b/ }).first().click({ timeout: 60_000 });
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 180_000 });
  };
  const pick = async (id: string, name?: string | RegExp) => {
    await page.locator(`#${id}`).click();
    await (name ? page.getByRole("option", { name }) : page.getByRole("option").first()).click();
  };
  // the confirmation hides the form behind it, so only the "saved" notice says the delete is done
  const remove = async () => {
    await dialog().getByRole("button", { name: en.common.delete }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: en.common.delete }).click();
    await expect(page.getByText(en.common.saved, { exact: true }).first()).toBeVisible({ timeout: 180_000 });
  };
  const findEntry = async () => {
    await page.goto("/transactions");
    await page.getByRole("searchbox").first().fill(tag);
    return page.getByRole("row").filter({ hasText: mine });
  };

  await test.step("add a vehicle with a tax date", async () => {
    await page.goto("/assets");
    await page.getByRole("button", { name: en.assets.add }).click();
    await page.locator("#asset-name").fill(tag);
    await pick("asset-type", en.assets.types.VEHICLE);
    await page.locator("#asset-taxDue").click();
    const calendar = page.getByRole("dialog", { name: en.common.dateField.dialog });
    await calendar.getByRole("gridcell").filter({ hasText: /^28$/ }).last().click();
    await calendar.getByRole("button", { name: en.common.dateRange.apply }).click();
    await save();
  });

  await test.step("add a fuel type and a fill-up", async () => {
    await page.goto("/fuel");
    await page.getByRole("tab", { name: en.fuel.types }).click();
    await page.getByRole("button", { name: en.fuel.addType }).click();
    await page.locator("#ft-name").fill(tag);
    await page.locator("#ft-price").fill("10000");
    await save();
    // the fill-up button lives on the Fills tab (since 2026-12-17)
    await page.getByRole("tab", { name: en.fuel.fills }).click();
    await page.getByRole("button", { name: en.fuel.add, exact: true }).click();
    await pick("fuel-vehicle", tag);
    await pick("fuel-type", tag);
    await page.locator("#fuel-odometer").fill("1000");
    await page.locator("#fuel-total").fill("50000");
    await page.locator("#fuel-total").blur();
    await expect(page.locator("#fuel-liters")).toHaveValue("5");
    await pick("fuel-account");
    await save();
    await expect(page.getByRole("button", { name: new RegExp(`${tag}.*5 l`) })).toBeVisible();
  });

  await test.step("its expense opens the fill-up, and follows a new cost", async () => {
    const rows = await findEntry();
    await rows.first().click();
    await page.getByRole("button", { name: en.transactions.openLogEntry }).or(page.getByRole("link", { name: en.transactions.openLogEntry })).click();
    await expect(page).toHaveURL(/\/fuel\?log=/, { timeout: 90_000 });
    await expect(page.getByRole("dialog", { name: en.fuel.edit })).toBeVisible();
    await page.locator("#fuel-total").fill("60000");
    await page.locator("#fuel-total").blur();
    await save();
    await expect((await findEntry()).filter({ hasText: "60.000" })).toHaveCount(1);
  });

  await test.step("the vehicle page shows it", async () => {
    await page.goto("/assets");
    await page.getByRole("link", { name: `${en.assets.details}: ${tag}` }).click();
    await expect(page.getByRole("heading", { level: 1, name: tag })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole("link", { name: new RegExp(`${en.vehicles.fuel}.*6 l`) })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  await test.step("deleting the fill-up removes its expense", async () => {
    await page.goto("/fuel");
    // another vehicle may have the latest fill, and the page opens on that one
    if (await page.locator("#fuel-shown").count()) await pick("fuel-shown", tag);
    // the row opens to its details, where Delete asks first
    await page.getByRole("button", { name: new RegExp(`${tag}.*6 l`) }).click();
    await page.getByRole("button", { name: en.common.delete, exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: en.common.delete }).click();
    await expect(page.getByText(en.common.deleted, { exact: true }).first()).toBeVisible({ timeout: 180_000 });
    const rows = await findEntry();
    await page.waitForTimeout(5_000);
    await expect(rows).toHaveCount(0);
  });

  await test.step("the tax date is listed and on Notifications, then deleted", async () => {
    const title = new RegExp(`${en.assets.taxDue.replace(/[()]/g, "\\$&")} · ${tag}`);
    await page.goto("/notifications");
    await expect(page.getByText(title).first()).toBeVisible();
    await page.goto("/important-dates");
    await page.getByRole("button", { name: title }).click();
    await remove();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: en.importantDates.title })).toBeVisible();
    await expect(page.getByRole("button", { name: title })).toHaveCount(0);
  });

  expect(errors).toEqual([]);
});
