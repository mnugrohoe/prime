"use server";

import { listsChanged, sheetsChanged } from "@/lib/sheets-cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/features/auth";
import { historyChanged } from "@/features/accounts";
import { getLedger } from "@/features/transactions";
import { countLinks, renameKeyRow } from "@/lib/db";
import { categoryKeywordModel, categoryModel } from "./category.model";
import { listCategories } from "./category.queries";
import { fixedCategories, isFixed, normalizeKeyword } from "./category.rules";
import { categoryInputSchema, type CategoryInput } from "./category.schema";

// Categories are household data: any member may add or change them (Settings → Categories, Q96).
// Fixed categories keep their name and stay active (category.rules.ts). No category changes its type.

/** Adds a category, or changes the one with `appId`, and replaces its keywords. */
export async function saveCategory(appId: string | null, input: CategoryInput): Promise<ActionResult<{ appId: string }>> {
  await requireSession();
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  const keywords = [...new Set(data.keywords.map(normalizeKeyword))];

  try {
    const all = await listCategories();
    const current = appId ? all.find((c) => c.appId === appId) : undefined;
    if (appId && !current) return fail("NOT_FOUND", "Category gone");
    if (current && isFixed(current.name) && data.name !== current.name)
      return fail("VALIDATION", "Fixed category", { fields: { name: ["fixed"] } });
    // the type gives every old row its sign, so it never changes after the category is made
    if (current && data.type !== current.type) return fail("VALIDATION", "Type fixed", { fields: { type: ["fixed"] } });
    if (!current && isFixed(data.name) && fixedCategories[data.name] !== data.type)
      return fail("VALIDATION", "Fixed name", { fields: { type: ["fixed"] } });
    if (all.some((c) => c.appId !== appId && c.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });
    const clash = all.find((c) => c.appId !== appId && c.keywords.some((k) => keywords.includes(k)));
    if (clash)
      return fail("VALIDATION", "Keyword taken", {
        fields: { keywords: ["taken"] },
        category: clash.name,
        keyword: clash.keywords.find((k) => keywords.includes(k)),
      });

    const model = await categoryModel();
    const row = { name: data.name, type: data.type, in_reports: data.inReports, in_wealth: data.inWealth };
    const id = current ? current.appId : (await model.create({ ...row, active: true })).id;
    if (current) {
      await model.updateById(id, row);
      // rows hold the name (Q101): a new name is written into them, so their ids keep resolving
      await renameKeyRow("category", current.name, data.name, () => model.updateById(id, { name: current.name }));
    }

    // keywords: remove the ones dropped, add the new ones
    const keywordModel = await categoryKeywordModel();
    const before = current?.keywords ?? [];
    const dropped = before.filter((k) => !keywords.includes(k));
    const added = keywords.filter((k) => !before.includes(k));
    if (dropped.length) await keywordModel.delete({ category_app_id: id, keyword: { in: dropped } });
    if (added.length) await keywordModel.createMany(added.map((keyword) => ({ keyword, category: data.name })));

    sheetsChanged();
    listsChanged();
    // wealth by day counts only the rows of categories in wealth
    if (current && current.inWealth !== data.inWealth) historyChanged();
    return ok({ appId: id });
  } catch (error) {
    return storageFailed("categories.save", error);
  }
}

/** Hides a category from new entries, or shows it again. Old rows keep it. */
export async function setCategoryActive(appId: string, active: boolean): Promise<ActionResult<null>> {
  await requireSession();
  try {
    const current = (await listCategories()).find((c) => c.appId === appId);
    if (!current) return fail("NOT_FOUND", "Category gone");
    if (!active && isFixed(current.name)) return fail("VALIDATION", "Fixed category", { fields: { active: ["fixed"] } });
    await (await categoryModel()).updateById(appId, { active });
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("categories.setActive", error);
  }
}

/**
 * Deletes a category nothing uses, with its keywords. A fixed category, or one that an entry, a bill
 * (recurring) or a budget points at, is refused with LINKED and the count: deactivate it instead.
 */
export async function deleteCategory(appId: string): Promise<ActionResult<null>> {
  await requireSession();
  try {
    // one row read, not listCategories(): its per-request cache would hand the page re-render after
    // this action the list from before the delete
    const current = await (await categoryModel()).findById(appId);
    if (!current) return fail("NOT_FOUND", "Category gone");
    if (isFixed(current.name)) return fail("VALIDATION", "Fixed category", { fields: { name: ["fixed"] } });
    const [ledger, bills, budgets] = await Promise.all([
      getLedger(),
      countLinks("recurring", "category_app_id", appId),
      countLinks("budget", "category_app_id", appId),
    ]);
    const entries = ledger.categoryUse[appId] ?? 0;
    if (entries + bills + budgets > 0) return fail("LINKED", "Category in use", { entries, bills, budgets });
    await (await categoryKeywordModel()).delete({ category_app_id: appId });
    await (await categoryModel()).deleteById(appId);
    sheetsChanged();
    listsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("categories.delete", error);
  }
}
