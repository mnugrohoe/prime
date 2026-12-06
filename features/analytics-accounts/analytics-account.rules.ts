// Pure rules of analytics accounts. No Sheets calls.

export interface AnalyticsAccount {
  appId: string;
  name: string;
  budgetIdr: number | null;
  startDate: Date | null;
  endDate: Date | null;
  active: boolean;
  remarks: string;
}

/** Spent so far in IDR: expenses count up, income (a refund) counts down. */
export function spentIdr(signedIdrValues: number[]): number {
  return 0 - signedIdrValues.reduce((sum, value) => sum + value, 0);
}
