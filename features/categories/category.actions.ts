"use server";

import { listsChanged, sheetsChanged } from "@/lib/sheets-cache";
import { fail, ok, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/features/auth";
import { historyChanged } from "@/features/accounts";
import { renameKeyRow } from "@/lib/db";
import { categoryKeywordModel, categoryModel } from "./category.model";
import { listCategories } from "./category.queries";
import { fixedCategories, isFixed, normalizeKeyword, parentProblem } from "./category.rules";
import { categoryInputSchema, type CategoryInput } from "./category.schema";

// Categories are household data: any member may add or change them (Settings → Categories, Q96).
// Fixed categories keep their name and stay active (category.rules.ts). No category changes its type.
// A category may sit under a parent of its type: two levels only (docs/19-CATEGORIES.md §1).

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
    const parentIssue = parentProblem({ appId, name: data.name, type: data.type }, data.parentAppId, all);
    // an archived parent that already holds it may stay
    if (parentIssue && !(parentIssue === "missing" && current?.parentAppId === data.parentAppId && all.some((c) => c.appId === data.parentAppId)))
      return fail("VALIDATION", "Parent refused", { fields: { parentAppId: [parentIssue] } });
    // one keyword, one category per type: an expense and an income may share a word (the form suggests within a type)
    const clash = all.find((c) => c.appId !== appId && c.type === data.type && c.keywords.some((k) => keywords.includes(k)));
    if (clash)
      return fail("VALIDATION", "Keyword taken", {
        fields: { keywords: ["taken"] },
        category: clash.name,
        keyword: clash.keywords.find((k) => keywords.includes(k)),
      });

    const model = await categoryModel();
    const parentName = data.parentAppId ? (all.find((c) => c.appId === data.parentAppId)?.name ?? null) : null;
    const row = {
      name: data.name,
      type: data.type,
      in_reports: data.inReports,
      in_wealth: data.inWealth,
      parent: parentName,
      remarks: data.remarks || null,
      icon: data.icon,
    };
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
  // a server action takes whatever a request sends: "false" would skip the checks below (Cloudflare audit F-e9ee2b3762)
  if (typeof appId !== "string" || typeof active !== "boolean") return fail("VALIDATION", "Bad input");
  try {
    const current = (await listCategories()).find((c) => c.appId === appId);
    if (!current) return fail("NOT_FOUND", "Category gone");
    if (!active && isFixed(current.name)) return fail("VALIDATION", "Fixed category", { fields: { active: ["fixed"] } });
    // a group is archived after its children, so no active category sits under an archived one
    if (!active && (await listCategories()).some((c) => c.parentAppId === appId && c.active))
      return fail("VALIDATION", "Children active", { fields: { active: ["children"] } });
    await (await categoryModel()).updateById(appId, { active });
    sheetsChanged();
    return ok(null);
  } catch (error) {
    return storageFailed("categories.setActive", error);
  }
}
