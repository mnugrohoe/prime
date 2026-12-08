import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "progress",
  name: "Project progress",
  summary: "The build plan as a page: releases, their steps and what is done.",
  category: "experimental",
  status: "experimental",
  since: "0.1.0",
  depends: ["auth"],
  routes: ["/progress"],
  data: [],
  services: [],
  docs: ["docs/08-IMPLEMENTATION.md"],
});
