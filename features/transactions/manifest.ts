import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "transactions",
  name: "Transactions",
  summary: "Every entry: the list with filters and views, the form, transfers and splits, and the xlsx import.",
  category: "finance",
  status: "stable",
  since: "0.1.0",
  depends: ["accounts", "analytics-accounts", "auth", "categories", "debts", "exchange-rates", "recurring", "users"],
  routes: ["/transactions", "/api/transactions/import-template"],
  data: ["transaction"],
  services: ["supabase", "sheets"],
  docs: ["docs/02-DESIGN.md §3.6", "docs/02-DESIGN.md §3.7"],
});
