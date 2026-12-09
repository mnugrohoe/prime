"use server";

import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { namesById, renameKeyRow } from "@/lib/db";
import { sheetsChanged } from "@/lib/sheets-cache";
import { requireSession } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { listCategories } from "@/features/categories";
import { allTransactionRows } from "@/features/transactions";
import { recurringModel } from "./recurring.model";
import { recurringInputSchema, type RecurringValues } from "./recurring.schema";

// Write side of the recurring bills (R2), used by the REST API until the R2 screens arrive. Any member
// may change them. Links are names in the row; the data store fills the ids from them (Q101). A bill
// that payments point to is not deleted: end it with an `endDate` instead.

const linkFailed = (field: string) => fail("VALIDATION", `Bad ${field}`, { fields: { [field]: ["missing"] } });

export async function saveRecurring(appId: string | null, input: RecurringValues): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = recurringInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const model = await recurringModel();
    const all = await model.findMany();
    const current = appId ? all.find((r) => r.id === appId) : undefined;
    if (appId && !current) return fail("NOT_FOUND", "Bill gone");
    if (all.some((r) => r.id !== appId && r.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });
    const [categories, accounts, debts] = await Promise.all([listCategories(), listAccounts(), namesById("debt")]);
    const category = categories.find((c) => c.appId === data.categoryAppId);
    if (!category) return linkFailed("categoryAppId");
    const account = accounts.find((a) => a.appId === data.accountAppId);
    if (!account) return linkFailed("accountAppId");
    const debt = data.debtAppId ? debts.get(data.debtAppId) : null;
    if (data.debtAppId && !debt) return linkFailed("debtAppId");

    const row = {
      name: data.name,
      amount: data.amount,
      is_variable: data.isVariable,
      auto_pay: data.autoPay,
      category: category.name,
      account: account.name,
      recurring_type: data.type,
      recurring_interval: data.interval,
      recurring_schedule: data.schedule,
      start_date: data.startDate,
      end_date: data.endDate,
      remind_schedule: data.remindSchedule,
      debt: debt ?? null,
      remarks: data.remarks,
    };
    if (current) {
      await model.updateById(current.id, row);
      await renameKeyRow("recurring", current.name, data.name, () => model.updateById(current.id, { name: current.name }));
      sheetsChanged();
      return ok({ appId: current.id });
    }
    const created = await model.create(row);
    sheetsChanged();
    return ok({ appId: created.id });
  } catch (error) {
    return storageFailed("recurring.save", error);
  }
}

export async function deleteRecurring(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    if ((await allTransactionRows()).some((row) => row.recurring_app_id === appId))
      return fail("LINKED", "Payments point to this bill; set an endDate instead");
    if (!(await (await recurringModel()).deleteById(appId))) return fail("NOT_FOUND", "Bill gone");
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("recurring.delete", error);
  }
}
