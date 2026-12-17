// Pure: which phone tab a page belongs to (antislop audit 012 #2). A page reached from Profile marks
// Profile; Notifications is opened from Home's bell, so it marks Home.

export type TabKey = "dashboard" | "transactions" | "chat" | "accounts" | "more";

/** The pages the phone reaches through Profile. */
export const PROFILE_PAGES = ["/settings", "/budget", "/recurring", "/debts", "/todo", "/assets", "/fuel", "/maintenance", "/vendors", "/important-dates", "/tasks", "/categories", "/analytics-accounts", "/progress", "/design"];

const under = (route: string, base: string) => route === base || route.startsWith(`${base}/`);

export function activeTab(route: string): TabKey | null {
  if (under(route, "/dashboard") || under(route, "/notifications")) return "dashboard";
  if (under(route, "/transactions")) return "transactions";
  if (under(route, "/chat")) return "chat";
  if (under(route, "/accounts")) return "accounts";
  return under(route, "/more") || PROFILE_PAGES.some((page) => under(route, page)) ? "more" : null;
}

/** The second-level pages whose back link the frame draws; Settings and an account draw their own. */
export function backFor(route: string): "home" | "more" | null {
  if (route === "/notifications") return "home";
  return route !== "/settings" && !route.startsWith("/settings/") && PROFILE_PAGES.some((page) => under(route, page)) ? "more" : null;
}
