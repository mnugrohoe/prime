"use server";

import { z } from "zod";
import { fail, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { parseDay } from "@/lib/dates";
import { requireSession } from "@/features/auth";
import { findCategoryByName, listCategories } from "@/features/categories";
import { allTransactionRows, createTransaction } from "@/features/transactions";
import { listAccounts } from "./account.queries";
import { getRangeSums } from "./reconcile.queries";
import { adjustmentFor, rangeSums, type RangeSums } from "./reconcile.rules";

// Reconcile's write (R1.8): one Adjustment In or Adjustment Out row on the range's last day, for the
// difference between the real balance and Prime's. The balance is summed again here from fresh rows,
// so a change made since the page opened is counted.

const inputSchema = z.object({
  accountAppId: z.string().min(1).max(100),
  /** `yyyy-MM-dd`: the day the real balance belongs to. */
  to: z.string().refine((v) => parseDay(v) !== null, "day"),
  /** Negative for a card that is owed. */
  realBalance: z.number().finite(),
});

const rangeSchema = z
  .object({
    accountAppId: z.string().min(1).max(100),
    from: z.string().refine((v) => parseDay(v) !== null, "day"),
    to: z.string().refine((v) => parseDay(v) !== null, "day"),
  })
  .refine((v) => v.from <= v.to, { path: ["to"], message: "order" });

/** Prime's sums for a range the page picked, read without loading the page again. */
export async function fetchRangeSums(input: z.infer<typeof rangeSchema>): Promise<ActionResult<RangeSums>> {
  await requireSession();
  const parsed = rangeSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const { accountAppId, from, to } = parsed.data;
  try {
    const account = (await listAccounts()).find((a) => a.appId === accountAppId);
    if (!account) return fail("NOT_FOUND", "Account gone");
    return { ok: true, data: await getRangeSums(accountAppId, parseDay(from)!, parseDay(to)!, account.currency) };
  } catch (error) {
    return storageFailed("accounts.reconcile", error);
  }
}

export async function addAdjustment(input: z.infer<typeof inputSchema>): Promise<ActionResult<{ appIds: string[]; difference: number }>> {
  const user = await requireSession();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const { accountAppId, realBalance } = parsed.data;
  const to = parseDay(parsed.data.to)!;
  try {
    const account = (await listAccounts()).find((a) => a.appId === accountAppId);
    if (!account) return fail("NOT_FOUND", "Account gone");
    const [rows, categories] = await Promise.all([allTransactionRows(), listCategories()]);
    const types = new Map(categories.map((c) => [c.appId, c.type]));
    const { after } = rangeSums(rows, (id) => types.get(id), accountAppId, to, to, account.currency);
    const adjustment = adjustmentFor(after, realBalance, account.currency);
    if (!adjustment) return fail("VALIDATION", "Already equal", { fields: { realBalance: ["equal"] } });
    const category = await findCategoryByName(adjustment.category);
    if (!category) return fail("NOT_FOUND", "Adjustment category missing", { fields: { realBalance: ["category"] }, category: adjustment.category });
    const saved = await createTransaction({
      date: to,
      person: account.person ?? user.person ?? "Bersama",
      categoryAppId: category.appId,
      accountAppId,
      amount: adjustment.amount,
      description: "",
      recurringAppId: null,
      debtAppId: null,
      analyticsAccountAppId: null,
    });
    if (!saved.ok) return saved;
    return { ok: true, data: { appIds: saved.data.appIds, difference: adjustment.difference } };
  } catch (error) {
    return storageFailed("accounts.reconcile", error);
  }
}
