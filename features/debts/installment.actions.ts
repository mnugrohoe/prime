"use server";

import { fail, storageFailed, validationFailed, type ActionResult } from "@/lib/action-result";
import { requireSession } from "@/features/auth";
import { listAccounts } from "@/features/accounts";
import { listCategories } from "@/features/categories";
import { recordTransactions } from "@/features/transactions";
import { toIsoDay, todayIn } from "@/lib/dates";
import { autoPayDue, billState, deleteRecurring, listRecurring, saveRecurring } from "@/features/recurring";
import { deleteDebt, saveDebt } from "./debt.actions";
import { installmentEntries, installmentPlan } from "./debt.rules";
import { installmentInputSchema, type InstallmentValues } from "./debt.schema";

// A card installment (owner, 2026-12-14): a borrowed debt for the whole amount, which shows what is open,
// and a monthly auto pay bill on the card, which records each charge. No entry for the purchase itself,
// so the spending counts once, month by month, as the card statement has it. The one-time admin fee and a
// charge already due are recorded on save.

export async function saveInstallment(input: InstallmentValues): Promise<ActionResult<{ appId: string }>> {
  const user = await requireSession();
  const parsed = installmentInputSchema.safeParse(input);
  if (!parsed.success) return validationFailed(parsed.error);
  const data = parsed.data;
  try {
    const card = (await listAccounts()).find((a) => a.appId === data.accountAppId);
    if (card?.type !== "CREDIT_CARD") return fail("VALIDATION", "Not a credit card", { fields: { accountAppId: ["missing"] } });
    // checked before anything is written; saveDebt checks the debts' names itself
    if ((await listRecurring()).some((bill) => bill.name.toLowerCase() === data.name.toLowerCase()))
      return fail("VALIDATION", "Name taken", { fields: { name: ["taken"] } });

    // recordTransactions takes its links as given, so the fee's category is checked here
    if (data.adminFee !== null && !(await listCategories()).some((c) => c.appId === data.adminCategoryAppId && c.type === "EXPENSE" && c.active))
      return fail("VALIDATION", "Bad category", { fields: { adminCategoryAppId: ["missing"] } });

    const { total, endDate } = installmentPlan(data.monthly, data.months, data.firstDate);
    const debt = await saveDebt(null, {
      date: data.firstDate,
      type: "BORROWED",
      name: data.name,
      description: data.description,
      amount: total,
      accountAppId: data.accountAppId,
      remarks: null,
      initialTransactionAppId: null,
    });
    if (!debt.ok) return debt;
    const bill = await saveRecurring(null, {
      name: data.name,
      amount: data.monthly,
      isVariable: false,
      autoPay: true,
      categoryAppId: data.categoryAppId,
      accountAppId: data.accountAppId,
      type: "MONTHLY",
      interval: 1,
      schedule: String(data.firstDate.getUTCDate()),
      startDate: data.firstDate,
      endDate,
      remindSchedule: null,
      debtAppId: debt.data.appId,
      remarks: null,
    });
    // half an installment is worse than none: the debt goes again
    if (!bill.ok) {
      await deleteDebt(debt.data.appId);
      return bill;
    }
    const schedule = { type: "MONTHLY" as const, interval: 1, schedule: String(data.firstDate.getUTCDate()), startDate: data.firstDate, endDate };
    const today = todayIn(user.timezone);
    const due = autoPayDue(billState(schedule, [], today), today).map((period) => period.due);
    const entries = installmentEntries(data, { billAppId: bill.data.appId, debtAppId: debt.data.appId }, due);
    try {
      await recordTransactions(entries.map((entry) => ({ ...entry, date: toIsoDay(entry.date) })));
    } catch (error) {
      await deleteRecurring(bill.data.appId);
      await deleteDebt(debt.data.appId);
      throw error;
    }
    return bill;
  } catch (error) {
    return storageFailed("debts.installment", error);
  }
}
