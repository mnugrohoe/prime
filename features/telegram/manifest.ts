import { defineManifest } from "@/lib/feature-manifest";

export const manifest = defineManifest({
  key: "telegram",
  name: "Telegram",
  summary: "The assistant chat on Telegram: a member links their own Telegram chat from the app with a one-time code, then writes to the bot like in the app. A beta for Developers.",
  category: "platform",
  status: "experimental",
  since: "0.1.18",
  depends: ["assistant", "auth", "users"],
  routes: ["/api/telegram"],
  data: ["telegram_links", "telegram_link_codes", "telegram_updates"],
  services: ["supabase", "telegram"],
  docs: ["docs/08-IMPLEMENTATION.md §6b"],
});
