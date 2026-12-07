"use server";

import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { renameKeyRow } from "@/lib/db";
import { sheetsChanged } from "@/lib/sheets-cache";
import { requireSession } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { recurringModel } from "@/features/recurring";
import { allTransactionRows } from "@/features/transactions";
import { debtModel } from "./debt.model";
import { debtInputSchema, type DebtValues } from "./debt.schema";

// Write side of the debts, used by the REST API until their screens arrive. Any member may change them.
// The account is a name in the row; the data store fills its id (Q101). A debt that payments or a bill
// point to is not deleted.

export async function saveDebt(appId: string | null, input: DebtValues): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = debtInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const model = await debtModel();
    const all = await model.findMany();
    const current = appId ? all.find((d) => d.id === appId) : undefined;
    if (appId && !current) return fail("NOT_FOUND", "Debt gone");
    if (all.some((d) => d.id !== appId && d.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });
    const account = data.accountAppId ? (await listAccounts()).find((a) => a.appId === data.accountAppId) : null;
    if (data.accountAppId && !account) return fail("VALIDATION", "Bad accountAppId", { fields: { accountAppId: ["missing"] } });

    const row = {
      date: data.date,
      type: data.type,
      name: data.name,
      description: data.description,
      amount: data.amount,
      account: account?.name ?? null,
      remarks: data.remarks,
      initial_transaction_app_id: data.initialTransactionAppId,
    };
    if (current) {
      await model.updateById(current.id, row);
      await renameKeyRow("debt", current.name, data.name, () => model.updateById(current.id, { name: current.name }));
      sheetsChanged();
      return ok({ appId: current.id });
    }
    const created = await model.create(row);
    sheetsChanged();
    return ok({ appId: created.id });
  } catch (error) {
    return storageFailed("debts.save", error);
  }
}

export async function deleteDebt(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    const model = await debtModel();
    const debt = await model.findById(appId);
    if (!debt) return fail("NOT_FOUND", "Debt gone");
    if ((await allTransactionRows()).some((row) => row.debt_app_id === appId)) return fail("LINKED", "Payments point to this debt");
    if ((await (await recurringModel()).findMany()).some((bill) => bill.debt_app_id === appId)) return fail("LINKED", "A bill points to this debt");
    await model.deleteById(appId);
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("debts.delete", error);
  }
}
