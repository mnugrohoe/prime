"use client";

import { type ViewText } from "@/components/view-switch";
import type { Messages } from "@/lib/i18n/messages";

export interface BudgetText {
  views: ViewText;
  charts: Messages["accounts"]["charts"];
  t: Messages["budget"];
  common: Messages["common"];
  errors: Messages["errors"];
}

export interface Line {
  appId: string;
  categoryAppId: string;
  name: string;
  amountIdr: number;
  start: string;
  end: string | null;
}

export interface CategoryChoice {
  appId: string;
  name: string;
  parent: string | null;
}

/** The last day of a `yyyy-MM` month, `yyyy-MM-dd`. */
export const lastDay = (key: string) => {
  const [year, month] = key.split("-").map(Number) as [number, number];
  return `${key}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, "0")}`;
};
