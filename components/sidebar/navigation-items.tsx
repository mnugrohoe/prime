import {
  ListIcon,
  WalletIcon,
  TargetIcon,
  RefreshCwIcon,
  HandCoinsIcon,
  HouseIcon,
  PackageIcon,
  WrenchIcon,
  FuelIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  ChartColumnIcon,
  PaletteIcon,
  ArrowLeftIcon,
  UserRoundIcon,
  BellIcon,
  KeyRoundIcon,
  MailIcon,
  DatabaseIcon,
  KeySquareIcon,
  StoreIcon,
  TagsIcon,
  FolderKanbanIcon,
  BugIcon,
  CircleHelpIcon,
  UsersIcon,
  ShapesIcon,
  ListChecksIcon,
  ClipboardListIcon,
  MessageCircleIcon,
  InfoIcon,
  MessagesSquareIcon,
} from "lucide-react";
import { canAccess, type Access, type Role } from "@/lib/roles";
import type { Messages } from "@/lib/i18n/messages";
import { settingsPath, settingsSections, type SettingsSection } from "@/lib/settings-sections";

type NavMessages = Messages["nav"];

export interface NavItem {
  key: keyof NavMessages["items"];
  /** Route path without a locale prefix, as in docs/03-ARCHITECTURE.md §2. */
  url: string;
  icon: React.ReactNode;
  /** Other routes that are this same entry's tabs. */
  also?: string[];
  /** Shown only once the page exists; flip to true when its feature ships. */
  built: boolean;
  /** Who sees it (lib/roles.ts); member when absent. The page itself must check the role too. */
  access?: Access;
  /** Left out of the phone's Menu: a page drawn for a computer only (the Figma draft, redesign stage 3). */
  computerOnly?: boolean;
}

export interface NavGroup {
  key: keyof NavMessages["groups"];
  items: NavItem[];
  /** The label is for screen readers only (the back link needs no visible heading). */
  hiddenLabel?: boolean;
}

// Tasks and Maintenance are both kept; Performance is dropped (Q26).
// pages with a tab of their own on a phone: Home, Transactions, Chat, and Money's four (Notifications marks Home)
const TAB_KEYS: NavItem["key"][] = ["dashboard", "notifications", "transactions", "chat", "accounts", "budget", "recurring", "debts"];

const allNavigations: NavGroup[] = [
  {
    key: "overview",
    items: [
      { key: "dashboard", url: "/dashboard", icon: <HouseIcon />, built: true },
      { key: "chat", url: "/chat", icon: <MessageCircleIcon />, built: true, access: "member" },
      { key: "notifications", url: "/notifications", icon: <BellIcon />, built: true },
    ],
  },
  {
    key: "finance",
    items: [
      {
        key: "transactions",
        url: "/transactions",
        icon: <ListIcon />,
        built: true,
      },
      { key: "accounts", url: "/accounts", icon: <WalletIcon />, built: true },
      { key: "budget", url: "/budget", icon: <TargetIcon />, built: true },
      { key: "recurring", url: "/recurring", icon: <RefreshCwIcon />, built: true },
      { key: "debts", url: "/debts", icon: <HandCoinsIcon />, built: true },
      // Money's group in UX-N4: Reports reads with the money pages, not in a group of one (redesign stage 3)
      { key: "reports", url: "/reports", icon: <ChartColumnIcon />, built: true },
    ],
  },
  {
    key: "assets",
    items: [
      { key: "assets", url: "/assets", icon: <PackageIcon />, built: true },
      { key: "fuel", url: "/fuel", icon: <FuelIcon />, built: true },
      // what is due (/tasks) is a tab of it, and its vendors sit beside it (owner 2026-12-17)
      { key: "maintenance", url: "/maintenance", icon: <WrenchIcon />, built: true, also: ["/tasks"] },
      { key: "vendors", url: "/vendors", icon: <StoreIcon />, built: true },
    ],
  },
  {
    key: "home",
    items: [
      { key: "todo", url: "/todo", icon: <ClipboardListIcon />, built: true },
      {
        key: "importantDates",
        url: "/important-dates",
        icon: <CalendarDaysIcon />,
        built: true,
      },
      { key: "calendar", url: "/calendar", icon: <CalendarRangeIcon />, built: true },
    ],
  },
  {
    // the lists the money pages are built from, apart from daily money (antislop audit 012 #7)
    key: "setup",
    items: [
      { key: "categories", url: "/categories", icon: <TagsIcon />, built: true },
      { key: "analyticsAccounts", url: "/analytics-accounts", icon: <FolderKanbanIcon />, built: true },
    ],
  },
  {
    // the owner's Figma draft, viewable while the screens are built (DESIGN.md §0); Developers only
    key: "experimental",
    items: [
      { key: "progress", url: "/progress", icon: <ListChecksIcon />, built: true, access: "developer" },
      { key: "designSystem", url: "/design/system", icon: <ShapesIcon />, built: true, access: "developer" },
      { key: "designDraft", url: "/design/draft", icon: <PaletteIcon />, built: true, access: "developer", computerOnly: true },
      // the chat review beta, also linked from the chat itself (C7b)
      { key: "chatReview", url: "/chat/review", icon: <MessagesSquareIcon />, built: true, access: "developer" },
    ],
  },
];

const settingsIcons: Record<SettingsSection, React.ReactNode> = {
  profile: <UserRoundIcon />,
  theme: <PaletteIcon />,
  alerts: <BellIcon />,
  security: <KeyRoundIcon />,
  developer: <BugIcon />,
  members: <UsersIcon />,
  spreadsheets: <DatabaseIcon />,
  emailSender: <MailIcon />,
  apiKeys: <KeySquareIcon />,
  guide: <CircleHelpIcon />,
  about: <InfoIcon />,
};

const settingsItem = (section: (typeof settingsSections)[number]): NavItem => ({
  key: section.key,
  url: settingsPath(section.key),
  icon: settingsIcons[section.key],
  built: true,
  access: section.access,
});

// Inside Settings the sidebar lists its pages instead of the app's, with a way back (owner request).
const settingsNavigations: NavGroup[] = [
  {
    key: "back",
    hiddenLabel: true,
    items: [{ key: "backToApp", url: "/dashboard", icon: <ArrowLeftIcon />, built: true }],
  },
  { key: "settings", items: settingsSections.filter((s) => s.group === "account").map(settingsItem) },
  { key: "household", items: settingsSections.filter((s) => s.group === "household").map(settingsItem) },
  // Developer has one page, so it closes the App group instead of a group of one (redesign stage 3, Hick)
  { key: "app", items: [...settingsSections.filter((s) => s.group === "app"), ...settingsSections.filter((s) => s.group === "developer")].map(settingsItem) },
];

/**
 * The routes of every built page that has no tab of its own, plus Settings: the pages whose phone tab is Menu
 * (audit 014 N6). Read from the nav groups, so a new page marks Menu without a second list to edit.
 */
export const MENU_ROUTES: string[] = [
  "/settings",
  ...allNavigations.flatMap((group) => group.items.filter((item) => item.built && !TAB_KEYS.includes(item.key)).flatMap((item) => [item.url, ...(item.also ?? [])])),
];

/** True on a Settings page, where the sidebar shows the Settings menu. */
export function isSettingsRoute(route: string): boolean {
  return route === "/settings" || route.startsWith("/settings/");
}

/** The groups and built pages this user may see on this route; empty groups are dropped. */
export function visibleNavigations(role: Role, route: string): NavGroup[] {
  return (isSettingsRoute(route) ? settingsNavigations : allNavigations)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.built && canAccess(role, item.access ?? "member")),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * The pages of the phone's Menu (owner request 2026-12-05): the app's groups without the pages that have a tab
 * of their own (Money's four sit in its row of tabs) (owner 2026-12-17; Notifications stays, antislop audit 012 #1), then the Settings groups, so
 * daily pages read before settings. No back link. Redesign stage 3 (Hick): no group of one: Notifications
 * opens the list with no heading, Setup's lists join Money's (Reports, Categories, Analytics accounts), and a
 * page drawn for a computer only is left out.
 */
export function moreNavigations(role: Role): NavGroup[] {
  const onPhone = (item: NavItem) => !item.computerOnly && (item.key === "notifications" || !TAB_KEYS.includes(item.key));
  const setup = allNavigations.find((group) => group.key === "setup")?.items ?? [];
  const app = allNavigations
    .filter((group) => group.key !== "setup")
    .map((group): NavGroup => {
      if (group.key === "overview") return { ...group, hiddenLabel: true, items: group.items.filter(onPhone) };
      if (group.key === "finance") return { ...group, items: [...group.items, ...setup].filter(onPhone) };
      return { ...group, items: group.items.filter(onPhone) };
    });
  return [...app, ...settingsNavigations.filter((group) => group.key !== "back")]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.built && canAccess(role, item.access ?? "member")),
    }))
    .filter((group) => group.items.length > 0);
}

/** Every page and setting this user may open, by group, for the menu search (owner 2026-12-17). */
export function searchNavigations(role: Role): NavGroup[] {
  return [...allNavigations, ...settingsNavigations.filter((group) => group.key !== "back")]
    .map((group) => ({ ...group, items: group.items.filter((item) => item.built && canAccess(role, item.access ?? "member")) }))
    .filter((group) => group.items.length > 0);
}

/** The search's entries: each page with its name and its group's, in this language. */
export function searchEntries(role: Role, nav: NavMessages, href: (url: string) => string) {
  return searchNavigations(role).flatMap((group) =>
    group.items.map((item) => ({ href: href(item.url), label: nav.items[item.key], group: nav.groups[group.key], icon: item.icon })),
  );
}
