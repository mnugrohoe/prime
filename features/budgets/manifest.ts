import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "budgets",
  name: "Budget",
  summary: "A monthly budget per category, with what was spent against it and the last six months.",
  category: "finance",
  status: "beta",
  since: "0.1.2",
  depends: ["accounts", "auth", "categories", "dashboard", "exchange-rates", "transactions", "users"],
  routes: ["/budget"],
  data: ["budget"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.16"],
});
