import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "more",
  name: "More",
  summary: "The phone's More tab: every page and setting the user may open.",
  category: "overview",
  status: "stable",
  since: "0.1.0",
  depends: ["auth"],
  routes: ["/more"],
  data: [],
  services: [],
  docs: ["docs/02-DESIGN.md §3.1"],
});
