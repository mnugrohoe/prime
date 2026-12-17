import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "api",
  name: "REST API",
  summary: "The /api/v1 endpoints for every feature: list with filters, get, create, change and delete, with an OpenAPI description.",
  category: "platform",
  status: "internal",
  since: "0.1.6",
  depends: ["accounts", "analytics-accounts", "api-keys", "assets", "auth", "budgets", "categories", "debts", "exchange-rates", "fuel", "important-dates", "maintenance", "recurring", "reminders", "sync", "transactions", "users", "vendors"],
  routes: ["/api/v1/[resource]", "/api/v1/[resource]/[id]", "/api/v1/openapi.json"],
  data: [],
  services: ["supabase"],
  docs: ["docs/18-REST-API.md", "docs/05-API.md"],
});
