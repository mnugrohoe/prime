import {
  ListIcon,
  WalletIcon,
  TargetIcon,
  RefreshCwIcon,
  HandCoinsIcon,
  LayoutDashboardIcon,
  PackageIcon,
  WrenchIcon,
  FuelIcon,
  SquareCheckBigIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  ChartColumnIcon,
  PaletteIcon,
  ArrowLeftIcon,
  UserRoundIcon,
  BellIcon,
  KeyRoundIcon,
  SheetIcon,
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
  /** Shown only once the page exists; flip to true when its feature ships. */
  built: boolean;
  /** Who sees it (lib/roles.ts); member when absent. The page itself must check the role too. */
  access?: Access;
}

export interface NavGroup {
  key: keyof NavMessages["groups"];
  items: NavItem[];
  /** The label is for screen readers only (the back link needs no visible heading). */
  hiddenLabel?: boolean;
}

// Tasks and Maintenance are both kept; Performance is dropped (Q26).
const allNavigations: NavGroup[] = [
  {
    key: "overview",
    items: [
      { key: "dashboard", url: "/dashboard", icon: <LayoutDashboardIcon />, built: true },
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
    key: "assets",
    items: [
      { key: "assets", url: "/assets", icon: <PackageIcon />, built: true },
      { key: "fuel", url: "/fuel", icon: <FuelIcon />, built: true },
      { key: "maintenance", url: "/maintenance", icon: <WrenchIcon />, built: true },
      { key: "tasks", url: "/tasks", icon: <SquareCheckBigIcon />, built: true },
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
        built: false,
      },
      { key: "calendar", url: "/calendar", icon: <CalendarRangeIcon />, built: false },
    ],
  },
  {
    key: "reports",
    items: [{ key: "reports", url: "/reports", icon: <ChartColumnIcon />, built: false }],
  },
  {
    // the owner's Figma draft, viewable while the screens are built (DESIGN.md §0); Developers only
    key: "experimental",
    items: [
      { key: "progress", url: "/progress", icon: <ListChecksIcon />, built: true, access: "developer" },
      { key: "designSystem", url: "/design/system", icon: <ShapesIcon />, built: true, access: "developer" },
      { key: "designDraft", url: "/design/draft", icon: <PaletteIcon />, built: true, access: "developer" },
    ],
  },
];

const settingsIcons: Record<SettingsSection, React.ReactNode> = {
  profile: <UserRoundIcon />,
  alerts: <BellIcon />,
  security: <KeyRoundIcon />,
  developer: <BugIcon />,
  members: <UsersIcon />,
  spreadsheets: <SheetIcon />,
  emailSender: <MailIcon />,
  data: <DatabaseIcon />,
  apiKeys: <KeySquareIcon />,
  vendors: <StoreIcon />,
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
  { key: "developer", items: settingsSections.filter((s) => s.group === "developer").map(settingsItem) },
  { key: "app", items: settingsSections.filter((s) => s.group === "app").map(settingsItem) },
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
 * Every page this user may open, for the phone's More page (owner request 2026-12-05): the app's groups
 * without Home (the tab bar has it; Notifications stays, antislop audit 012 #1), then the Settings groups.
 * No back link.
 */
export function moreNavigations(role: Role): NavGroup[] {
  const app = allNavigations.map((group) => ({ ...group, items: group.items.filter((item) => item.key !== "dashboard") }));
  return [...app, ...settingsNavigations.filter((group) => group.key !== "back")]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.built && canAccess(role, item.access ?? "member")),
    }))
    .filter((group) => group.items.length > 0);
}
