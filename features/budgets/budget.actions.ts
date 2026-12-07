"use server";

import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { sheetsChanged } from "@/lib/sheets-cache";
import { requireSession } from "@/features/auth";
import { listCategories } from "@/features/categories";
import { budgetModel } from "./budget.model";
import { budgetInputSchema, type BudgetValues } from "./budget.schema";

// Write side of the budgets (R4), used by the REST API until the R4 screens arrive. Any member may change
// them. The row holds the category's name; the data store fills `category_app_id` from it (Q101).

export async function saveBudget(appId: string | null, input: BudgetValues): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const category = (await listCategories()).find((c) => c.appId === data.categoryAppId);
    if (!category || (!category.active && !appId)) return fail("VALIDATION", "Bad categoryAppId", { fields: { categoryAppId: ["missing"] } });
    const row = { category: category.name, amount_idr: data.amountIdr, start_date: data.startDate, end_date: data.endDate };
    const model = await budgetModel();
    if (appId) {
      const saved = await model.updateById(appId, row);
      if (!saved) return fail("NOT_FOUND", "Budget gone");
      sheetsChanged();
      return ok({ appId });
    }
    const created = await model.create(row);
    sheetsChanged();
    return ok({ appId: created.id });
  } catch (error) {
    return storageFailed("budgets.save", error);
  }
}

export async function deleteBudget(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    if (!(await (await budgetModel()).deleteById(appId))) return fail("NOT_FOUND", "Budget gone");
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("budgets.delete", error);
  }
}
