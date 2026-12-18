import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "search",
  name: "Search",
  summary: "The command palette's add actions and its search of transactions, assets and vendors (Ctrl+K and the top bar button).",
  category: "platform",
  status: "beta",
  since: "0.1.27",
  depends: ["accounts", "assets", "auth", "categories", "transactions", "users", "vendors"],
  routes: ["/api/search"],
  data: [],
  services: ["sheets"],
  docs: ["DESIGN.md §0", "docs/05-API.md §3"],
});
