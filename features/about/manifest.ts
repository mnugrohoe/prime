import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "about",
  name: "About",
  summary: "The app's version, what changed in each version that reached production, and the features with what each one needs.",
  category: "settings",
  status: "stable",
  since: "0.1.7",
  depends: [],
  routes: ["/settings/about"],
  data: [],
  services: [],
  docs: ["CHANGELOG.md", "docs/02-DESIGN.md §3.4"],
});
