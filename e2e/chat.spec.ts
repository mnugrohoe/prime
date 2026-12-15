import { expect, test } from "@playwright/test";
import en from "../messages/en.json" with { type: "json" };
import { expectNoSidewaysScroll, watchErrors } from "./helpers";

// The assistant chat (C5, Developers): full screen, only the log scrolls, the composer stays in view.
const t = en.chat;

test("Chat: fills the screen, the page does not scroll and the composer stays in view", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/chat");
  await expect(page.getByRole("heading", { level: 1, name: t.title })).toBeVisible();
  const composer = page.getByRole("textbox", { name: t.placeholder });
  await expect(composer).toBeVisible();
  const send = page.getByRole("button", { name: t.send });
  await expect(send).toBeDisabled();
  await composer.fill("kopi 25rb cash");
  await expect(send).toBeEnabled();
  // the page itself never scrolls, and the composer sits inside the viewport
  const { scroll, inner, bottom } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollHeight,
    inner: window.innerHeight,
    bottom: document.querySelector("form textarea")!.getBoundingClientRect().bottom,
  }));
  expect(scroll).toBeLessThanOrEqual(inner + 1);
  expect(bottom).toBeLessThanOrEqual(inner);
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

// Sending adds rows to the development chat history, so it runs only with E2E_WRITE=1.
test("Chat: a balance question answers with a table", async ({ page }) => {
  test.skip(!process.env.E2E_WRITE, "writes chat history; set E2E_WRITE=1");
  const errors = watchErrors(page);
  await page.goto("/chat");
  await page.getByRole("textbox", { name: t.placeholder }).fill("saldo");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("table").last()).toBeVisible();
  await expect(page.getByRole("columnheader", { name: en.chat.answer.cols.balance }).last()).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

// Timing, date jump and guidance (owner 2026-12-15). Writes chat history, so E2E_WRITE=1 only.
test("Chat: times, a day separator that opens the date jump, and examples after a message it cannot read", async ({ page }) => {
  test.skip(!process.env.E2E_WRITE, "writes chat history; set E2E_WRITE=1");
  const errors = watchErrors(page);
  await page.goto("/chat");
  await page.getByRole("textbox", { name: t.placeholder }).fill("zzqx wvut");
  await page.keyboard.press("Enter");
  // the bot cannot read it: example questions appear to tap
  const examples = page.getByRole("group", { name: t.tryTitle }).last();
  await expect(examples).toBeVisible();
  // each message has its time, and today has a separator
  await expect(page.getByText(/^\d{2}:\d{2}$/).last()).toBeVisible();
  const separator = page.getByRole("button", { name: new RegExp(`^${t.today}`) }).first();
  await expect(separator).toBeVisible();
  // the separator opens the calendar; today carries chat, so it can be picked
  await separator.click();
  await expect(page.getByText(t.jumpHint).first()).toBeVisible();
  await page.getByRole("gridcell").filter({ has: page.locator("button:not([disabled])") }).last().getByRole("button").click();
  await expect(page.getByText(t.jumpHint)).toBeHidden();
  // tapping an example sends it
  await examples.getByRole("button", { name: "saldo" }).click();
  await expect(page.getByRole("table").last()).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

// Feedback (owner 2026-12-15): the chips under a saved reply fix it in place, and the review shows the counts.
test("Chat: a saved reply can be corrected from its chips, then undone", async ({ page }) => {
  test.skip(!process.env.E2E_WRITE, "adds and removes one transaction; set E2E_WRITE=1");
  const errors = watchErrors(page);
  await page.goto("/chat");
  await page.getByRole("textbox", { name: t.placeholder }).fill("e2e kopi 25rb cash");
  await page.keyboard.press("Enter");
  const chip = page.getByRole("button", { name: new RegExp(`^${en.chat.answer.cols.category}:`) }).last();
  await expect(chip).toBeVisible();
  await chip.click();
  const items = page.getByRole("menuitem");
  await items.nth(1).click();
  await expect(page.getByText(/^Changed to /).last()).toBeVisible();
  await page.getByRole("button", { name: t.undo }).last().click();
  await expect(page.getByText(t.undone).last()).toBeVisible();
  expect(errors).toEqual([]);
});

test("Chat review: the numbers and the missed phrases show", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/chat/review");
  await expect(page.getByRole("heading", { level: 1, name: t.review.title })).toBeVisible();
  await expect(page.getByText(t.review.replies, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: t.review.misses })).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});
