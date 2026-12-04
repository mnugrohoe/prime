import {
  ArrowLeftRightIcon,
  WalletIcon,
  TargetIcon,
  RefreshCwIcon,
  HandCoinsIcon,
  LayoutDashboardIcon,
  PackageIcon,
  WrenchIcon,
  SquareCheckBigIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  ChartColumnIcon,
  PaletteIcon,
} from "lucide-react";
import type { Messages } from "@/lib/i18n/messages";

type NavMessages = Messages["nav"];

export interface NavItem {
  key: keyof NavMessages["items"];
  /** Route path without a locale prefix, as in docs/03-ARCHITECTURE.md §2. */
  url: string;
  icon: React.ReactNode;
  /** Shown only once the page exists; flip to true when its feature ships. */
  built: boolean;
}

export interface NavGroup {
  key: keyof NavMessages["groups"];
  items: NavItem[];
}

// Tasks and Maintenance are both kept; Performance is dropped (Q26).
const allNavigations: NavGroup[] = [
  {
    key: "overview",
    items: [
      { key: "dashboard", url: "/dashboard", icon: <LayoutDashboardIcon />, built: true },
    ],
  },
  {
    key: "finance",
    items: [
      {
        key: "transactions",
        url: "/transactions",
        icon: <ArrowLeftRightIcon />,
        built: false,
      },
      { key: "accounts", url: "/accounts", icon: <WalletIcon />, built: false },
      { key: "budget", url: "/budget", icon: <TargetIcon />, built: false },
      { key: "recurring", url: "/recurring", icon: <RefreshCwIcon />, built: false },
      { key: "debts", url: "/debts", icon: <HandCoinsIcon />, built: false },
    ],
  },
  {
    key: "assets",
    items: [
      { key: "assets", url: "/assets", icon: <PackageIcon />, built: false },
      { key: "maintenance", url: "/maintenance", icon: <WrenchIcon />, built: false },
      { key: "tasks", url: "/tasks", icon: <SquareCheckBigIcon />, built: false },
    ],
  },
  {
    key: "home",
    items: [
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
    // the owner's Figma draft, viewable while the screens are built (DESIGN.md §0)
    key: "experimental",
    items: [{ key: "designDraft", url: "/design/draft", icon: <PaletteIcon />, built: true }],
  },
];

export const navigations: NavGroup[] = allNavigations
  .map((group) => ({ ...group, items: group.items.filter((item) => item.built) }))
  .filter((group) => group.items.length > 0);
