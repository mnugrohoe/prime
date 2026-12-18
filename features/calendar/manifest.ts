import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "calendar",
  name: "Calendar",
  summary: "One month of bills, important dates and services due, with each day's money in, out and net.",
  category: "finance",
  status: "beta",
  since: "0.1.27",
  depends: ["accounts", "assets", "auth", "fuel", "important-dates", "maintenance", "recurring", "transactions", "users"],
  routes: ["/calendar"],
  data: [],
  services: ["sheets"],
  docs: ["docs/02-DESIGN.md §3.15"],
});
