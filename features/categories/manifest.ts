import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "categories",
  name: "Categories",
  summary: "Income, expense and transfer categories in groups one level deep, with keywords that suggest a category; archived, never deleted.",
  category: "finance",
  status: "stable",
  since: "0.1.0",
  depends: ["accounts", "auth", "transactions"],
  routes: ["/categories"],
  data: ["category", "category_keyword"],
  services: ["supabase", "sheets"],
  docs: ["docs/19-CATEGORIES.md", "docs/02-DESIGN.md §3.9"],
});
