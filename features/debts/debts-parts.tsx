"use client";

import { type ViewText } from "@/components/view-switch";
import { formatDate } from "@/lib/dates";
import type { Messages } from "@/lib/i18n/messages";
import { type TransactionsText } from "@/features/transactions/client";
import { type DebtProgress, type DebtType } from "./debt.rules";

export interface DebtsText {
  views: ViewText;
  t: Messages["debts"];
  common: Messages["common"];
  errors: Messages["errors"];
  entry: TransactionsText;
}

export interface DebtItem extends DebtProgress {
  appId: string;
  name: string;
  type: DebtType;
  date: string;
  description: string | null;
  amount: number;
  accountAppId: string | null;
  remarks: string | null;
  initialTransactionAppId: string | null;
  /** The monthly bill that pays it (an installment), when there is one. */
  bill: { appId: string; name: string; amount: number; categoryAppId: string; accountAppId: string } | null;
  entries: { appId: string; day: string; amount: number; income: boolean; accountAppId: string; description: string | null }[];
}

export type Action = "repay" | "more" | "start";

export const day = (iso: string) => formatDate(new Date(`${iso}T00:00:00Z`));
