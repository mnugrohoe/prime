import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { watchErrors } from "./helpers";

// Home's Add opens the entry form on Home itself (owner 2026-12-09), and the phone keypad groups the digits
// as they are typed, putting the total in the field only on ⏎. Nothing is saved: the form is closed without Save.
const t = en.transactions;

test("Home: Add expense opens the form in place, and the keypad groups the digits", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the shortcuts card is on the phone");
  const errors = watchErrors(page);
  await page.goto("/dashboard");
  // the dev server's round badge sits on the keypad's 0; production has none
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
  const home = page.url();
  await page.getByRole("button", { name: en.dashboard.addExpense }).click();
  const form = page.getByRole("dialog", { name: t.add });
  await expect(form).toBeVisible();
  expect(page.url()).toBe(home);

  await form.getByRole("textbox", { name: t.amount }).click();
  const keypad = page.getByRole("dialog", { name: en.common.calculator.title });
  for (const key of ["1", "2", "5", "0", "0"]) await keypad.getByRole("button", { name: key, exact: true }).click();
  await expect(keypad.locator("output")).toHaveText("12.500");
  // the field changes only on ⏎
  // (the open keypad hides the form from the accessibility tree: the field by its id)
  await expect(page.locator("#tx-amount")).toHaveValue("");
  await keypad.getByRole("button", { name: en.common.calculator.use }).click();
  await expect(form.getByRole("textbox", { name: t.amount })).toHaveValue("12.500");
  expect(errors).toEqual([]);
});
