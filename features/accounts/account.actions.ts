"use server";

import { listsChanged, sheetsChanged } from "@/lib/sheets-cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { todayIn } from "@/lib/dates";
import { renameKeyRow } from "@/lib/db";
import { requireSession } from "@/features/auth";
import { findCategoryByName } from "@/features/categories";
import { createTransaction, getLedger } from "@/features/transactions";
import { accountModel } from "./account.model";
import { listAccounts } from "./account.queries";
import { typeFields } from "./account.rules";
import { accountInputSchema, type AccountInput } from "./account.schema";

// Write side of accounts (R1.4). Any member may add or change accounts. An account is never deleted,
// only deactivated, so old rows keep their account (docs/04-DATABASE.md §3).

export async function saveAccount(appId: string | null, input: AccountInput): Promise<ActionResult<{ appId: string }>> {
  const user = await requireSession();
  const parsed = accountInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;

  try {
    const all = await listAccounts();
    const current = appId ? all.find((a) => a.appId === appId) : undefined;
    if (appId && !current) return fail("NOT_FOUND", "Account gone");
    if (all.some((a) => a.appId !== appId && a.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });
    // the balance is in the account currency, so the currency is fixed once rows exist
    if (current && current.currency !== data.currency && ((await getLedger()).accounts[current.appId]?.rowCount ?? 0) > 0)
      return fail("VALIDATION", "Currency fixed", { fields: { currency: ["hasRows"] } });

    const fields = typeFields(data.type, data);
    const row = {
      name: data.name,
      curr: data.currency,
      type: data.type,
      person: data.person,
      credit_limit: fields.creditLimit,
      statement_day: fields.statementDay,
      due_day: fields.dueDay,
      target: fields.target,
      remarks: data.remarks || null,
      logo: data.logo || null,
      color: data.color || null,
    };
    const model = await accountModel();
    if (current) {
      await model.updateById(current.appId, row);
      // rows hold the name (Q101): a new name is written into them, so their ids keep resolving
      await renameKeyRow("account", current.name, data.name, () => model.updateById(current.appId, { name: current.name }));
      sheetsChanged();
      listsChanged();
      return ok({ appId: current.appId });
    }

    const created = await model.create({ ...row, active: true });
    if (data.openingBalance) {
      const category = await findCategoryByName(data.openingBalance > 0 ? "Opening Balance" : "Opening Balance Out");
      if (!category) return fail("NOT_FOUND", "Opening Balance category missing", { fields: { openingBalance: ["category"] } });
      const opening = await createTransaction({
        date: data.openingDate ?? todayIn(user.timezone),
        person: data.person ?? user.person ?? "Bersama",
        categoryAppId: category.appId,
        accountAppId: created.id,
        amount: Math.abs(data.openingBalance),
        description: "",
        recurringAppId: null,
        debtAppId: null,
        analyticsAccountAppId: null,
      });
      if (!opening.ok) return opening;
    }
    sheetsChanged();
    listsChanged();
    return ok({ appId: created.id });
  } catch (error) {
    return storageFailed("accounts.save", error);
  }
}

/** Hides an account from the form and the list, or shows it again. Its rows stay. */
export async function setAccountActive(appId: string, active: boolean): Promise<ActionResult<null>> {
  await requireSession();
  try {
    if (!(await listAccounts()).some((a) => a.appId === appId)) return fail("NOT_FOUND", "Account gone");
    await (await accountModel()).updateById(appId, { active });
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("accounts.setActive", error);
  }
}
