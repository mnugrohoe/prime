import "server-only";
import { cache } from "react";
import type { TransactionType } from "@/lib/domain";
import { categoryKeywordModel, categoryModel } from "./category.model";
import { loggedRead, sheetsCacheEntry } from "@/lib/sheets-cache";
import type { Category } from "./category.rules";

// Read side of categories, keywords merged in: cached across requests (lib/sheets-cache.ts), once per request.

// an arrow: the cached function below is only defined once the module has run
export const listCategories = cache(() => readCategories());

async function readCategories(): Promise<Category[]> {
  "use cache: remote";
  sheetsCacheEntry();
  return loggedRead("categories.list", async () => {
  const [categories, keywords] = await Promise.all([
    (await categoryModel()).findMany({ orderBy: { field: "name", dir: "asc" } }),
    (await categoryKeywordModel()).findMany(),
  ]);
  const byCategory = new Map<string, string[]>();
  for (const k of keywords) {
    // a keyword whose category name no longer matches has no id: it is left out until fixed in the sheet
    if (!k.category_app_id) continue;
    byCategory.set(k.category_app_id, [...(byCategory.get(k.category_app_id) ?? []), k.keyword]);
  }
  return categories.map((c) => ({
    appId: c.id,
    name: c.name,
    type: c.type as TransactionType,
    inReports: c.in_reports,
    inWealth: c.in_wealth,
    active: c.active,
    parentAppId: c.parent_app_id ?? null,
    remarks: c.remarks ?? "",
    icon: c.icon ?? null,
    keywords: (byCategory.get(c.id) ?? []).sort(),
  }));
  });
}

/** The category with this exact name (the fixed ones: Transfer In, Opening Balance…). */
export async function findCategoryByName(name: string): Promise<Category | null> {
  return (await listCategories()).find((c) => c.name === name) ?? null;
}
