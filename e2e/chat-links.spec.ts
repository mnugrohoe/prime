import { expect, test } from "@playwright/test";
import pg from "pg";
import en from "../messages/en.json";

// Paying a bill from the chat links the entry to it (owner 2026-12-19). Development database only; the entry is undone.
const t = en.chat;

test("Chat: paying a bill by name links it, the link can be changed and taken off, then Undo", async ({ page }, info) => {
  test.skip(!process.env.E2E_WRITE, "adds and removes one transaction; set E2E_WRITE=1");
  test.skip(info.project.name !== "desktop", "both layouts share one chat, so a stateful test runs once");
  const db = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL || process.env.DATABASE_URL });
  db.on("error", () => {});
  await db.connect();
  const bills = await db.query("select app_id, name from data_recurring where active and not coalesce(is_variable, false) and name ~ '^[A-Za-z]{4,}$' order by name desc limit 1");
  const labels = await db.query("select app_id, name from data_analytics_account where name ~ '^[A-Za-z ]{4,}$' order by name limit 1");
  test.skip(bills.rowCount === 0 || labels.rowCount === 0, "needs a bill and a label");
  const [bill, label] = [bills.rows[0], labels.rows[0]];
  const stored = async () => (await db.query("select app_id, description, recurring_app_id, analytics_account_app_id from data_transaction where amount = 1237 and date > now() - interval '3 days'")).rows;
  expect(await stored()).toEqual([]);

  await page.goto("/chat");
  const box = page.getByRole("textbox", { name: t.placeholder });
  const bots = page.locator('[data-chat-message="bot"]');
  await expect(box).toBeVisible();
  const say = async (line: string) => {
    const before = await bots.count();
    await box.fill(line);
    await page.keyboard.press("Enter");
    await expect(bots).toHaveCount(before + 1, { timeout: 40_000 });
    return bots.last();
  };
  try {
    // stuck together on purpose: "payParkee" is how the owner typed it. The bill's own amount is offered or used
    const named = await say(`pay${bill.name}`);
    await expect(named).toContainText(bill.name);
    const undoNow = named.getByRole("button", { name: t.undo });
    if (await undoNow.isVisible()) {
      await expect(named).toContainText(t.linked.replace("{names}", bill.name));
      const before = await bots.count();
      await undoNow.click();
      await expect(bots).toHaveCount(before + 1, { timeout: 40_000 });
    } else {
      const amount = named.getByRole("button", { name: /^Rp/ });
      await expect(amount).toBeVisible();
      // answered by typing: the link is kept through the question
      const saved = await say("1237");
      await expect(saved).toContainText(t.linked.replace("{names}", bill.name));
      const rows = await stored();
      expect(rows).toHaveLength(1);
      expect(rows[0].recurring_app_id).toBe(bill.app_id);
      await expect(await say(`link ke #${label.name}`)).toContainText(t.linked.replace("{names}", `${bill.name}, ${label.name}`));
      expect((await stored())[0]).toMatchObject({ recurring_app_id: bill.app_id, analytics_account_app_id: label.app_id });
      await expect(await say("unlink")).toContainText(t.unlinked);
      expect((await stored())[0]).toMatchObject({ recurring_app_id: null, analytics_account_app_id: null });
      const before = await bots.count();
      // `saved` is whatever reply is last, so the entry's own reply is found by its amount; unlinked, it names no bill
      const own = bots.filter({ hasText: "1.237" }).last();
      await expect(own).not.toContainText(bill.name);
      await own.getByRole("button", { name: t.undo }).click();
      await expect(bots).toHaveCount(before + 1, { timeout: 40_000 });
    }
    expect(await stored()).toEqual([]);
  } finally {
    await db.end();
  }
});
