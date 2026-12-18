import { MENU_ROUTES } from "@/components/sidebar/navigation-items";

// Pure: which phone tab a page belongs to (antislop audit 012 #2, audit 014). A page reached from Menu marks
// Menu; Accounts, Budget, Recurring and Debts mark Money; Notifications is opened from Home's bell, so it marks Home.

export type TabKey = "dashboard" | "transactions" | "chat" | "money" | "more";

/** The pages the Money tab holds: its row of tabs shows on each one (audit 014 D2). */
export const MONEY_PAGES = ["/accounts", "/budget", "/recurring", "/debts"];


const under = (route: string, base: string) => route === base || route.startsWith(`${base}/`);

export function activeTab(route: string): TabKey | null {
  if (under(route, "/dashboard") || under(route, "/notifications")) return "dashboard";
  if (under(route, "/transactions")) return "transactions";
  if (under(route, "/chat")) return "chat";
  if (MONEY_PAGES.some((page) => under(route, page))) return "money";
  return under(route, "/more") || MENU_ROUTES.some((page) => under(route, page)) ? "more" : null;
}

/** The second-level pages whose back link the frame draws; Settings and an account draw their own. */
export function backFor(route: string): "home" | "more" | null {
  if (route === "/notifications") return "home";
  return route !== "/settings" && !route.startsWith("/settings/") && MENU_ROUTES.some((page) => under(route, page)) ? "more" : null;
}
