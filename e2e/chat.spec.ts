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
  // a phone widens its layout to fit an overflow, so the check above misses it: hold Send to the screen's own width
  const edge = await send.evaluate((el) => el.getBoundingClientRect().right);
  expect(edge).toBeLessThanOrEqual(page.viewportSize()!.width);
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
  // the bot cannot read it: example questions appear to tap, unless a model is configured and answers
  const examples = page.getByRole("group", { name: t.tryTitle }).last();
  const offered = await examples.waitFor({ timeout: 30_000 }).then(() => true, () => false);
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
  if (offered) {
    await examples.getByRole("button", { name: "saldo" }).click();
    await expect(page.getByRole("table").last()).toBeVisible();
  } else test.info().annotations.push({ type: "note", description: "a model answered: examples not checked" });
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});

// Feedback (owner 2026-12-15): the chips under a saved reply fix it in place, and the review shows the counts.
test("Chat: a saved reply can be corrected from its chips, then undone", async ({ page }, info) => {
  test.skip(!process.env.E2E_WRITE, "adds and removes one transaction; set E2E_WRITE=1");
  test.skip(info.project.name !== "desktop", "both layouts share one chat, so a stateful test runs once");
  const errors = watchErrors(page);
  await page.goto("/chat");
  // its own entry: never the chips of an older one, which would change a real transaction
  const composer = page.getByRole("textbox", { name: t.placeholder });
  // the history already holds old replies: wait for this message's own reply, never click an old one
  const bots = page.locator('[data-chat-message="bot"]');
  const botsBefore = await bots.count();
  await composer.fill("e2e kopi 85rb");
  await page.keyboard.press("Enter");
  await expect(bots).toHaveCount(botsBefore + 1);
  await expect(bots.last()).toContainText(t.ask.account);
  const newest = bots.last();
  await newest.getByRole("button").first().click();
  await expect(newest).toContainText(/Saved /);
  const chip = page.getByRole("button", { name: new RegExp(`^${en.chat.answer.cols.category}:`) }).last();
  await expect(chip).toBeVisible();
  await chip.click();
  await page.getByRole("menuitem").nth(1).click();
  await expect(page.getByText(/^Changed to /).last()).toBeVisible();
  await page.getByRole("button", { name: t.undo }).last().click();
  await expect(bots.last()).toContainText(t.undone);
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

// The bot waits for the account and the member types it (owner 2026-12-15: "mandiri cc" used to get "cannot read").
test("Chat: an account typed as the answer to 'Which account?' saves, then Undo", async ({ page }, info) => {
  test.skip(!process.env.E2E_WRITE, "adds and removes one transaction; set E2E_WRITE=1");
  test.skip(info.project.name !== "desktop", "both layouts share one chat, so a stateful test runs once");
  const errors = watchErrors(page);
  await page.goto("/chat");
  const composer = page.getByRole("textbox", { name: t.placeholder });
  // the history already holds old replies: wait for this message's own reply, never click an old one
  const bots = page.locator('[data-chat-message="bot"]');
  const botsBefore = await bots.count();
  await composer.fill("e2e kopi 85rb");
  await page.keyboard.press("Enter");
  await expect(bots).toHaveCount(botsBefore + 1);
  await expect(bots.last()).toContainText(t.ask.account);
  // the options listed under the question: type the first one's name instead of tapping it
  const name = (await bots.last().getByRole("button").first().innerText()).trim();
  const newest = bots.last();
  await composer.fill(name);
  // the question can show a moment before the box is ready, and an Enter pressed then is ignored
  await expect(page.getByRole("button", { name: t.send })).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(newest).toContainText(/Saved /);
  await page.getByRole("button", { name: t.undo }).last().click();
  await expect(bots.last()).toContainText(t.undone);
  expect(errors).toEqual([]);
});

// Several items in one message: one question for the shared account, one save, one Undo for all of them.
test("Chat: a list of items asks once for the account, saves them together, and Undo takes all back", async ({ page }, info) => {
  test.skip(!process.env.E2E_WRITE, "adds and removes transactions; set E2E_WRITE=1");
  test.skip(info.project.name !== "desktop", "both layouts share one chat, so a stateful test runs once");
  const errors = watchErrors(page);
  await page.goto("/chat");
  const composer = page.getByRole("textbox", { name: t.placeholder });
  // the history already holds old replies: wait for this message's own reply, never click an old one
  const bots = page.locator('[data-chat-message="bot"]');
  const botsBefore = await bots.count();
  await composer.fill("kopi 10rb, bensin 20rb");
  await page.keyboard.press("Enter");
  await expect(bots).toHaveCount(botsBefore + 1);
  await expect(bots.last()).toContainText(t.ask.account);
  const saved = page.getByText(/^Saved 2 entries/);
  const before = await saved.count();
  await bots.last().getByRole("button").first().click();
  await expect(saved).toHaveCount(before + 1);
  const undone = page.getByText(t.undone);
  const undoneBefore = await undone.count();
  await page.getByRole("button", { name: t.undo }).last().click();
  await expect(undone).toHaveCount(undoneBefore + 1);
  expect(errors).toEqual([]);
});
