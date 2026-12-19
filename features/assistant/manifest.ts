import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "assistant",
  name: "Assistant",
  summary: "The tools a chat assistant may call to read balances, spending, budgets, bills and to-dos, and to add a transaction (linked to its bill, debt or label) or a to-do, as the signed-in member.",
  category: "platform",
  status: "experimental",
  since: "0.1.17",
  depends: ["accounts", "analytics-accounts", "auth", "budgets", "categories", "dashboard", "debts", "exchange-rates", "recurring", "todos", "transactions"],
  routes: [],
  data: ["assistant_fallbacks"],
  services: ["supabase", "sheets"],
  docs: ["docs/08-IMPLEMENTATION.md §6b"],
});
