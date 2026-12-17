import { parseDay, toIsoDay } from "@/lib/dates";
import { isTransfer, type Person, type TransactionType } from "@/lib/domain";
import { entryModes, modeOf, type Category, type EntryMode } from "@/features/categories/client";
import { groupShape, type Transaction } from "./transaction.rules";
import type { Lookups } from "./transaction.view";
import { effectiveTransfer, transferCheck, type CurrencyOf, type FeeLine, type MoneyLine, type TransferReason } from "./transfer-parts";
import type { FormTarget } from "./transaction-form";

// The transaction form's rules without React (audit A6, 2026-12-17): where the fields start, what the device
// checks before sending, which message a server reason shows, and which save a press of Save makes. Pure and
// tested (transaction-form.draft.test.ts); transaction-form.tsx keeps the state and draws the fields.

/** A line of a split. */
export interface Line {
  key: number;
  /** The row this line is, when a split is edited. */
  appId?: string;
  categoryAppId: string | null;
  accountAppId: string | null;
  amount: number | null;
  description: string;
}

/** What the form starts from for a target: the rows it edits and every field's first value. */
export function formStart(target: FormTarget, lookups: Pick<Lookups, "categories" | "accounts" | "defaultPerson" | "today">) {
  const editing = target.kind === "edit" ? target.entry : null;
  /** Where the bill and debt links start: the row edited, or a copy that keeps them (Pay bill, Record repayment). */
  const links = editing ?? (target.kind === "copy" && target.keepLinks ? target.entry : { recurringAppId: null, debtAppId: null });
  const categoryById = new Map(lookups.categories.map((c) => [c.appId, c]));
  /** The rows of the transfer or split being edited as one. */
  const group = target.kind === "editGroup" ? target.legs : null;
  const typeOfLeg = (leg: Transaction) => categoryById.get(leg.categoryAppId)?.type;
  const groupKind = group ? groupShape(group.map(typeOfLeg), false) : null;
  const outLeg = group?.find((leg) => typeOfLeg(leg) === "TRANSFER_OUT") ?? null;
  const inLeg = group?.find((leg) => typeOfLeg(leg) === "TRANSFER_IN") ?? null;
  // a leg whose text differs from the transfer's (the out row's) keeps it; the same text follows the transfer's
  const asLine = (leg: Transaction, key: number): MoneyLine => ({
    key,
    appId: leg.appId,
    accountAppId: leg.accountAppId,
    amount: leg.amount,
    description: leg.description === outLeg?.description ? "" : leg.description,
  });
  /** A split whose lines all carry one text shows it once, above the lines. */
  const sharedText = group && group.every((leg) => leg.description === group[0]!.description) ? group[0]!.description : null;
  /** Where the fields start from: the row edited, the row duplicated, or the group's first (out) row. */
  const source = target.kind === "new" ? null : target.kind === "editGroup" ? (outLeg ?? target.legs[0]!) : target.entry;
  const groupAccounts = new Set(group?.map((leg) => leg.accountAppId));
  const groupCategories = new Set(group?.map((leg) => leg.categoryAppId));
  const editingType = editing ? categoryById.get(editing.categoryAppId)?.type : undefined;
  const sourceType = source ? categoryById.get(source.categoryAppId)?.type : undefined;
  const activeAccounts = lookups.accounts.filter((a) => a.active || a.appId === source?.accountAppId || groupAccounts.has(a.appId));
  const firstAccount =
    (target.kind === "new" && target.accountAppId) ||
    activeAccounts.find((a) => a.person === lookups.defaultPerson)?.appId ||
    activeAccounts[0]?.appId ||
    null;
  const isTransferGroup = groupKind === "transfer" && group !== null;

  const initial = {
    mode: (sourceType ? modeOf(sourceType) : (target.kind === "new" && target.mode) || "EXPENSE") as EntryMode,
    date:
      editing || (target.kind === "copy" && target.keepDate) ? toIsoDay(source!.date) : group ? toIsoDay(group[0]!.date) : lookups.today,
    person: (source?.person ?? lookups.defaultPerson) as Person,
    description: groupKind === "split" ? (sharedText ?? "") : (source?.description ?? ""),
    analyticsAppId: source?.analyticsAccountAppId ?? null,
    recurringAppId: links.recurringAppId as string | null,
    debtAppId: links.debtAppId as string | null,
    /** More starts open on an entry that has a link. */
    moreOpen: [links.recurringAppId, links.debtAppId, source?.analyticsAccountAppId].some(Boolean),
    accountAppId: source?.accountAppId ?? firstAccount,
    categoryAppId: source?.categoryAppId ?? null,
    categoryTouched: source !== null,
    analyticsTouched: editing !== null,
    // amounts are above 0: a 0 in a prefilled entry (Record more) leaves the field empty
    amount: source?.amount || null,
    split: groupKind === "split",
    lines:
      groupKind === "split" && group
        ? group.map((leg, index): Line => ({
            key: index + 1,
            appId: leg.appId,
            categoryAppId: leg.categoryAppId,
            accountAppId: leg.accountAppId,
            amount: leg.amount,
            description: sharedText === null ? leg.description : "",
          }))
        : ([] as Line[]),
    fromLines: isTransferGroup
      ? group.filter((leg) => typeOfLeg(leg) === "TRANSFER_OUT").map((leg, i) => asLine(leg, i + 1))
      : [{ key: 1, accountAppId: source?.accountAppId ?? firstAccount, amount: source?.amount ?? null } as MoneyLine],
    toLines: isTransferGroup
      ? group.filter((leg) => typeOfLeg(leg) === "TRANSFER_IN").map((leg, i) => asLine(leg, i + 101))
      : [{ key: 101, accountAppId: null, amount: null } as MoneyLine],
    fees: isTransferGroup
      ? group
          .filter((leg) => !isTransfer(typeOfLeg(leg) ?? "EXPENSE"))
          .map((leg, i): FeeLine => ({ ...asLine(leg, i + 201), categoryAppId: leg.categoryAppId, description: leg.description === outLeg?.description ? "" : leg.description }))
      : ([] as FeeLine[]),
  };

  return { editing, group, groupKind, outLeg, inLeg, source, groupCategories, editingType, linked: editing?.sourceType != null, activeAccounts, categoryById, initial };
}

export type FormStart = ReturnType<typeof formStart>;

/** The fields as the form holds them when Save is pressed. */
export interface FormDraft {
  mode: EntryMode;
  date: string;
  person: Person;
  description: string;
  accountAppId: string | null;
  categoryAppId: string | null;
  amount: number | null;
  split: boolean;
  lines: Line[];
  fromLines: MoneyLine[];
  toLines: MoneyLine[];
  fees: FeeLine[];
  recurringAppId: string | null;
  debtAppId: string | null;
  /** The analytics account sent: the one picked, or the office one a new office entry takes by itself. */
  analytics: string | null;
}

/** A reason the device shows next to a field; each has a message in `transactions.errors`. */
export type LocalReason = "date" | TransferReason;

/**
 * What would fail on the server, checked on the device before anything is sent (owner 2026-12-05), by field
 * key. A row made by a fuel or maintenance log is checked by its log, not here. The server checks the same again.
 */
export function localIssues(draft: FormDraft, start: Pick<FormStart, "editing" | "linked">, currencyOf: CurrencyOf): Record<string, LocalReason> {
  const issues: Record<string, LocalReason> = {};
  if (start.linked) return issues;
  if (!draft.date) issues.date = "date";
  if (draft.mode === "TRANSFER" && !start.editing) {
    Object.assign(issues, transferCheck(draft.fromLines, draft.toLines, draft.fees, currencyOf).issues);
  } else if (draft.split) {
    for (const line of draft.lines) {
      if (!line.categoryAppId) issues[`line.${line.key}.category`] = "pickCategory";
      if (!line.accountAppId) issues[`line.${line.key}.account`] = "pickAccount";
      if (!line.amount || line.amount <= 0) issues[`line.${line.key}.amount`] = "amount";
    }
  } else {
    if (!draft.accountAppId) issues.accountAppId = "pickAccount";
    if (!draft.categoryAppId) issues.categoryAppId = "pickCategory";
    if (!draft.amount || draft.amount <= 0) issues.amount = "amount";
  }
  return issues;
}

/**
 * The message key for the server's reasons on a field: a known reason's own message, else the field's general
 * one, else "VALIDATION" (the general error). `known` says which keys `transactions.errors` has.
 */
export function serverReason(field: string, reasons: string[], known: (key: string) => boolean): string {
  if (field === "amountIn" && reasons.includes("same")) return "sameAmount";
  if (field === "to" && reasons.includes("unbalanced")) return "unbalanced";
  if (field === "to" && reasons.includes("currencies")) return "currencies";
  if (field === "to" && reasons.includes("tooMany")) return "tooMany";
  if (field === "toAccountAppId" && reasons.includes("same")) return "same";
  const found = reasons.find(known);
  if (found) return found;
  if (field === "date") return "date";
  if (field.startsWith("amount")) return "amount";
  return "VALIDATION";
}

/** The fixed transfer category of this type, or else the first active one. */
export function transferCategory(categories: Category[], type: "TRANSFER_OUT" | "TRANSFER_IN"): string | null {
  const fixedName = type === "TRANSFER_OUT" ? "Transfer Out" : "Transfer In";
  return categories.find((c) => c.name === fixedName && c.active)?.appId ?? categories.find((c) => c.type === type && c.active)?.appId ?? null;
}

/** A plain row as sent: blanks as "" and 0 for the schema to name. */
function plainValues(draft: FormDraft) {
  return {
    date: draft.date,
    person: draft.person,
    description: draft.description,
    categoryAppId: draft.categoryAppId ?? "",
    accountAppId: draft.accountAppId ?? "",
    amount: draft.amount ?? 0,
    recurringAppId: draft.recurringAppId,
    debtAppId: draft.debtAppId,
    analyticsAccountAppId: draft.analytics,
  };
}

/** The transfer's lines as sent: the worked-out side filled in, blanks as "" and 0 for the schema to name. */
function transferLines(draft: FormDraft, currencyOf: CurrencyOf) {
  const { from, to } = effectiveTransfer(draft.fromLines, draft.toLines, currencyOf);
  const send = (line: MoneyLine) => ({ appId: line.appId, accountAppId: line.accountAppId ?? "", amount: line.amount ?? 0, description: line.description ?? "" });
  return { from: from.map(send), to: to.map(send), fees: draft.fees.map((fee) => ({ ...send(fee), categoryAppId: fee.categoryAppId ?? "" })) };
}

const splitLine = (line: Line) => ({ categoryAppId: line.categoryAppId ?? "", accountAppId: line.accountAppId ?? "", amount: line.amount ?? 0, description: line.description });

/**
 * Which save a press of Save makes, with what it sends. A plain new or edited row may save in the background
 * (`background`: the list shows it at once, docs/17-PERFORMANCE.md #2); its `draft` is the row it shows, with
 * `newId()` as the id of a new one.
 */
export function savePlan(
  draft: FormDraft,
  start: FormStart,
  target: FormTarget,
  options: { background: boolean; categories: Category[]; currencyOf: CurrencyOf; newId: () => string },
) {
  const { editing, group, groupKind, outLeg, inLeg, linked } = start;
  const base = { date: draft.date, person: draft.person, description: draft.description };
  const savedDate = editing ? (target.kind === "edit" ? (target.savedDate ?? editing.date) : editing.date) : null;
  const plainEdit = editing && target.kind === "edit" && target.legCount === 1 && !linked;
  const plainNew = !editing && !group && draft.mode !== "TRANSFER" && !draft.split;
  const day = parseDay(draft.date);
  if (options.background && day && (plainEdit || plainNew)) {
    const values = plainValues(draft);
    const row: Transaction = {
      ...values,
      appId: editing?.appId ?? options.newId(),
      date: day,
      description: draft.description.trim(),
      groupId: null,
      sourceType: null,
      sourceAppId: null,
      updatedAt: null,
    };
    return editing ? { kind: "backgroundEdit" as const, appId: editing.appId, values, savedDate: savedDate!, row } : { kind: "backgroundNew" as const, values, row };
  }
  if (group && groupKind === "transfer" && outLeg && inLeg)
    return {
      kind: "updateTransfer" as const,
      groupId: outLeg.groupId ?? "",
      input: { ...base, ...transferLines(draft, options.currencyOf), outCategoryAppId: outLeg.categoryAppId, inCategoryAppId: inLeg.categoryAppId },
    };
  if (group && groupKind === "split")
    return {
      kind: "updateSplit" as const,
      groupId: group[0]!.groupId ?? "",
      input: { ...base, lines: draft.lines.map((line) => ({ appId: line.appId, ...splitLine(line) })) },
    };
  if (editing) return { kind: "updateTransaction" as const, appId: editing.appId, values: plainValues(draft), savedDate: savedDate! };
  if (draft.mode === "TRANSFER")
    return {
      kind: "createTransfer" as const,
      input: {
        ...base,
        ...transferLines(draft, options.currencyOf),
        outCategoryAppId: transferCategory(options.categories, "TRANSFER_OUT") ?? "",
        inCategoryAppId: transferCategory(options.categories, "TRANSFER_IN") ?? "",
      },
    };
  if (draft.split) return { kind: "createSplit" as const, input: { ...base, lines: draft.lines.map(splitLine) } };
  return { kind: "createTransaction" as const, values: plainValues(draft) };
}

export type SavePlan = ReturnType<typeof savePlan>;

/** The types a row's category may take: a transfer leg keeps its type; a plain row picks from its mode's types. */
export function modeTypesFor(editingType: TransactionType | undefined, mode: EntryMode): readonly TransactionType[] {
  return editingType && isTransfer(editingType) ? [editingType] : entryModes[mode];
}
