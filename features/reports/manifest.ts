import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "reports",
  name: "Reports",
  summary: "One month with the year before it: cash flow, categories against budget and the month before, accounts, events and wealth, for everyone or one member.",
  category: "finance",
  status: "beta",
  since: "0.1.27",
  depends: ["accounts", "analytics-accounts", "auth", "budgets", "categories", "dashboard", "debts", "exchange-rates", "transactions", "users"],
  routes: ["/reports", "/api/reports/pdf"],
  data: [],
  services: ["sheets"],
  docs: ["docs/02-DESIGN.md §3.17"],
});
