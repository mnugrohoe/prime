"use server";

import { listsChanged, sheetsChanged } from "@/lib/sheets-cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { renameKeyRow } from "@/lib/db";
import { requireSession } from "@/features/auth";
import { analyticsAccountModel } from "./analytics-account.model";
import { listAnalyticsAccounts } from "./analytics-account.queries";
import { analyticsAccountInputSchema, type AnalyticsAccountInput } from "./analytics-account.schema";

// Household data: any member may add or change analytics accounts (Settings → Analytics accounts).

export async function saveAnalyticsAccount(
  appId: string | null,
  input: AnalyticsAccountInput,
): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = analyticsAccountInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const all = await listAnalyticsAccounts();
    if (appId && !all.some((a) => a.appId === appId)) return fail("NOT_FOUND", "Analytics account gone");
    if (all.some((a) => a.appId !== appId && a.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });
    const row = {
      name: data.name,
      budget_idr: data.budgetIdr,
      start_date: data.startDate,
      end_date: data.endDate,
      remarks: data.remarks || null,
    };
    const model = await analyticsAccountModel();
    const id = appId ?? (await model.create({ ...row, active: true })).id;
    if (appId) {
      await model.updateById(appId, row);
      // rows hold the name (Q101): a new name is written into them, so their ids keep resolving
      const before = all.find((a) => a.appId === appId)!.name;
      await renameKeyRow("analytics_account", before, data.name, () => model.updateById(appId, { name: before }));
    }
    sheetsChanged();
    listsChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("analyticsAccounts.save", error);
  }
}

/** Hides an analytics account from the form, or shows it again. Tagged rows keep it. */
export async function setAnalyticsAccountActive(appId: string, active: boolean): Promise<ActionResult<null>> {
  await requireSession();
  try {
    if (!(await listAnalyticsAccounts()).some((a) => a.appId === appId)) return fail("NOT_FOUND", "Analytics account gone");
    await (await analyticsAccountModel()).updateById(appId, { active });
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("analyticsAccounts.setActive", error);
  }
}
