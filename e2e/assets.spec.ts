import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { expectNoSidewaysScroll, watchErrors } from "./helpers";

// Assets and vendors (R3.1): the pages and their forms open on both layouts. Reads only.
test("Assets: the page and the add form open", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/assets");
  await expect(page.getByRole("heading", { level: 1, name: en.assets.title })).toBeVisible();
  await page.getByRole("button", { name: en.assets.add }).click();
  await expect(page.getByRole("dialog", { name: en.assets.add })).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test("Settings, Vendors: the section and the add form open", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/settings/vendors");
  await page.getByRole("button", { name: en.vendors.add }).click();
  await expect(page.getByRole("dialog", { name: en.vendors.add })).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test("Maintenance: the page opens", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/maintenance");
  await expect(page.getByRole("heading", { level: 1, name: en.maintenance.title })).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

test("Tasks and Notifications: the pages open", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/tasks");
  await expect(page.getByRole("heading", { level: 1, name: en.maintenance.tasks.title })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.goto("/notifications");
  await expect(page.getByRole("heading", { level: 1, name: en.notifications.title })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Fuel: the page opens", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/fuel");
  await expect(page.getByRole("heading", { level: 1, name: en.fuel.title })).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});
