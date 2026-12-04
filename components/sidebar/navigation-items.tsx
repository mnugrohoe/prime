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
} from "lucide-react";
import type { Messages } from "@/lib/i18n/messages";

type NavMessages = Messages["nav"];

export interface NavItem {
  key: keyof NavMessages["items"];
  /** Route path without a locale prefix, as in docs/03-ARCHITECTURE.md §2. */
  url: string;
  icon: React.ReactNode;
}

export interface NavGroup {
  key: keyof NavMessages["groups"];
  items: NavItem[];
}

// Tasks and Maintenance are both kept; Performance is dropped (Q26).
export const navigations: NavGroup[] = [
  {
    key: "overview",
    items: [
      { key: "dashboard", url: "/dashboard", icon: <LayoutDashboardIcon /> },
    ],
  },
  {
    key: "finance",
    items: [
      {
        key: "transactions",
        url: "/transactions",
        icon: <ArrowLeftRightIcon />,
      },
      { key: "accounts", url: "/accounts", icon: <WalletIcon /> },
      { key: "budget", url: "/budget", icon: <TargetIcon /> },
      { key: "recurring", url: "/recurring", icon: <RefreshCwIcon /> },
      { key: "debts", url: "/debts", icon: <HandCoinsIcon /> },
    ],
  },
  {
    key: "assets",
    items: [
      { key: "assets", url: "/assets", icon: <PackageIcon /> },
      { key: "maintenance", url: "/maintenance", icon: <WrenchIcon /> },
      { key: "tasks", url: "/tasks", icon: <SquareCheckBigIcon /> },
    ],
  },
  {
    key: "home",
    items: [
      {
        key: "importantDates",
        url: "/important-dates",
        icon: <CalendarDaysIcon />,
      },
      { key: "calendar", url: "/calendar", icon: <CalendarRangeIcon /> },
    ],
  },
  {
    key: "reports",
    items: [{ key: "reports", url: "/reports", icon: <ChartColumnIcon /> }],
  },
];
