import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "exchange-rates",
  name: "Exchange rates",
  summary: "Today's rate of each currency to IDR, fetched every night, so every amount has an IDR value.",
  category: "platform",
  status: "internal",
  since: "0.1.0",
  depends: ["accounts", "auth"],
  routes: [],
  data: ["exchange_rate"],
  services: ["supabase", "sheets", "exchange-rates"],
  docs: ["docs/04-DATABASE.md §5"],
});
