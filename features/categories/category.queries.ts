import "server-only";
import { cache } from "react";
import type { TransactionType } from "@/lib/domain";
import { categoryKeywordModel, categoryModel } from "./category.model";
import type { Category } from "./category.rules";

// Read side of categories: one read of each tab per request (React cache), keywords merged in.

export const listCategories = cache(async (): Promise<Category[]> => {
  const [categories, keywords] = await Promise.all([
    (await categoryModel()).findMany({ orderBy: { field: "name", dir: "asc" } }),
    (await categoryKeywordModel()).findMany(),
  ]);
  const byCategory = new Map<string, string[]>();
  for (const k of keywords) byCategory.set(k.category_app_id, [...(byCategory.get(k.category_app_id) ?? []), k.keyword]);
  return categories.map((c) => ({
    appId: c.id,
    name: c.name,
    type: c.type as TransactionType,
    inReports: c.in_reports,
    inWealth: c.in_wealth,
    active: c.active,
    keywords: (byCategory.get(c.id) ?? []).sort(),
  }));
});

/** The category with this exact name (the fixed ones: Transfer In, Opening Balance…). */
export async function findCategoryByName(name: string): Promise<Category | null> {
  return (await listCategories()).find((c) => c.name === name) ?? null;
}
