import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "dashboard",
  name: "Home",
  summary: "The first page: balances, cash flow, spending against budgets, bills due and the latest entries.",
  category: "overview",
  status: "stable",
  since: "0.1.0",
  depends: ["accounts", "assets", "assistant", "auth", "budgets", "categories", "chat", "debts", "exchange-rates", "fuel", "important-dates", "maintenance", "recurring", "reminders", "sync", "todos", "transactions", "users"],
  routes: ["/dashboard"],
  data: [],
  services: ["supabase"],
  docs: ["docs/02-DESIGN.md §3.5"],
});
