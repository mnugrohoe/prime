import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "guide",
  name: "Guide",
  summary: "Step by step for the things in Prime that take a few steps.",
  category: "settings",
  status: "beta",
  since: "0.1.13",
  depends: [],
  routes: ["/settings/guide"],
  data: [],
  services: [],
  docs: ["docs/02-DESIGN.md §3.4", "docs/08-IMPLEMENTATION.md §12"],
});
