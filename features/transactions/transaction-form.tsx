"use client";

import { SenText } from "@/components/money";
import { DateField } from "@/components/date-field";
import { useMemo, useState, useTransition } from "react";
import { ChevronDownIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { OpenLog } from "./open-log";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { FormSheetContent } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { AmountInput } from "@/components/amount-input";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import type { ActionResult } from "@/lib/action-result";
import { parseDay, toIsoDay } from "@/lib/dates";
import { isTransfer, persons, type Currency, type Person, type TransactionType } from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import { CategoryIcon, entryModes, isGroup, modeOf, mostUsed, suggestCategory, treeOrder, type Category, type EntryMode } from "@/features/categories/client";
import {
  createSplit,
  createTransaction,
  createTransfer,
  deleteTransaction,
  updateSplit,
  updateTransaction,
  updateTransfer,
  type Saved,
} from "./transaction.actions";
import { groupShape, officeAnalyticsId, type Transaction } from "./transaction.rules";
import { mostUsedAccounts, type Lookups } from "./transaction.view";
import type { TransactionsText } from "./transaction-list-parts";
import {
  effectiveTransfer,
  transferCheck,
  TransferFields,
  TransferSummary,
  type FeeLine,
  type MoneyLine,
} from "./transfer-fields";

// The transaction form in a sheet (R1.6, R1.7, docs/02-DESIGN.md §3.7). The type comes from the category;
// the tabs only narrow which categories are offered. Transfer writes one row per source, destination
// and fee (transfer-fields.tsx), Split several lines, each sharing one group_id. A transfer or split is
// edited as a whole (editGroup, owner 2026-12-05). A group of another shape (groupShape) is edited one
// row at a time. Deleting removes the whole group.

export type FormTarget =
  | { kind: "new"; accountAppId: string | null; /** The tab to open on; Expense when left out. */ mode?: EntryMode }
  | {
      kind: "edit";
      entry: Transaction;
      /** Rows in its transfer or split; 1 for a plain row. */
      legCount: number;
      /** The date the row is saved under, when `entry` holds edits that did not save. */
      savedDate?: Date;
    }
  /** A whole transfer or split (groupShape is not null for its rows). */
  | { kind: "editGroup"; legs: Transaction[] }
  /** A new entry prefilled from a plain row (the list's Duplicate), dated today. */
  | {
      kind: "copy";
      entry: Transaction;
      /** Keep the entry's date instead of today (a save that failed, a bill paid for a past period). */
      keepDate?: boolean;
      /** Save the entry's bill and debt links: Pay bill, Record repayment (a Duplicate drops them). */
      keepLinks?: boolean;
      /** The sheet's title and the line under it, instead of Add entry. */
      title?: string;
      note?: string;
    };

/** Saves a plain entry in the background after showing it (`useTransactionList().saveInBackground`). */
export type SaveInBackground = (
  draft: Transaction,
  save: () => Promise<ActionResult<Saved>>,
  retry: FormTarget,
  message: string,
) => void;

const modes = Object.keys(entryModes) as EntryMode[];

export function TransactionSheet({
  target,
  onClose,
  onSaved,
  onBackground,
  lookups,
  text,
}: {
  target: FormTarget | null;
  onClose: () => void;
  onSaved: (appIds: string[]) => void;
  onBackground?: SaveInBackground;
  lookups: Lookups;
  text: TransactionsText;
}) {
  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <FormSheetContent className="sm:max-w-lg">
        {target && (
          <TransactionForm
            key={
              target.kind === "new"
                ? "new"
                : target.kind === "editGroup"
                  ? `group-${target.legs[0]!.groupId}`
                  : `${target.kind}-${target.entry.appId}`
            }
            target={target}
            lookups={lookups}
            text={text}
            onDone={(ids) => {
              onSaved(ids);
              onClose();
            }}
            onBackground={
              onBackground &&
              ((...args) => {
                onClose();
                onBackground(...args);
              })
            }
          />
        )}
      </FormSheetContent>
    </Sheet>
  );
}

interface Line {
  key: number;
  /** The row this line is, when a split is edited. */
  appId?: string;
  categoryAppId: string | null;
  accountAppId: string | null;
  amount: number | null;
  description: string;
}

function TransactionForm({
  target,
  lookups,
  text,
  onDone,
  onBackground,
}: {
  target: FormTarget;
  lookups: Lookups;
  text: TransactionsText;
  onDone: (appIds: string[]) => void;
  onBackground?: SaveInBackground;
}) {
  const { t, common, people, types, errors } = text;
  const editing = target.kind === "edit" ? target.entry : null;
  /** Where the bill and debt links start: the row edited, or a copy that keeps them (Pay bill, Record repayment). */
  const links =
    editing ?? (target.kind === "copy" && target.keepLinks ? target.entry : { recurringAppId: null, debtAppId: null });
  const categoryById = useMemo(() => new Map(lookups.categories.map((c) => [c.appId, c])), [lookups.categories]);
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
  const accountById = useMemo(() => new Map(lookups.accounts.map((a) => [a.appId, a])), [lookups.accounts]);
  const editingType = editing ? categoryById.get(editing.categoryAppId)?.type : undefined;
  const sourceType = source ? categoryById.get(source.categoryAppId)?.type : undefined;
  const linked = editing?.sourceType != null;

  const activeAccounts = lookups.accounts.filter(
    (a) => a.active || a.appId === source?.accountAppId || groupAccounts.has(a.appId),
  );
  const firstAccount =
    (target.kind === "new" && target.accountAppId) ||
    activeAccounts.find((a) => a.person === lookups.defaultPerson)?.appId ||
    activeAccounts[0]?.appId ||
    null;

  const [mode, setMode] = useState<EntryMode>(
    sourceType ? modeOf(sourceType) : (target.kind === "new" && target.mode) || "EXPENSE",
  );
  const [date, setDate] = useState(
    editing || (target.kind === "copy" && target.keepDate)
      ? toIsoDay(source!.date)
      : group
        ? toIsoDay(group[0]!.date)
        : lookups.today,
  );
  const [person, setPerson] = useState<Person>(source?.person ?? lookups.defaultPerson);
  const [description, setDescription] = useState(groupKind === "split" ? (sharedText ?? "") : (source?.description ?? ""));
  const [analyticsAppId, setAnalyticsAppId] = useState<string | null>(source?.analyticsAccountAppId ?? null);
  const [recurringAppId, setRecurringAppId] = useState<string | null>(links.recurringAppId);
  const [debtAppId, setDebtAppId] = useState<string | null>(links.debtAppId);
  /** More starts open on an entry that has a link; decided once, as the form opens. */
  const [moreOpen] = useState(() => [links.recurringAppId, links.debtAppId, source?.analyticsAccountAppId].some(Boolean));
  const [accountAppId, setAccountAppId] = useState<string | null>(source?.accountAppId ?? firstAccount);
  const [categoryAppId, setCategoryAppId] = useState<string | null>(source?.categoryAppId ?? null);
  const [categoryTouched, setCategoryTouched] = useState(source !== null);
  const [analyticsTouched, setAnalyticsTouched] = useState(editing !== null);
  /** A new office entry is tagged by itself, until the field is changed by hand. */
  const analytics =
    analyticsAppId ?? (analyticsTouched ? null : officeAnalyticsId(categoryById.get(categoryAppId ?? "")?.type, lookups.analytics));
  // amounts are above 0: a 0 in a prefilled entry (Record more) leaves the field empty
  const [amount, setAmount] = useState<number | null>(source?.amount || null);
  const [split, setSplit] = useState(groupKind === "split");
  const [lines, setLines] = useState<Line[]>(
    groupKind === "split" && group
      ? group.map((leg, index) => ({
          key: index + 1,
          appId: leg.appId,
          categoryAppId: leg.categoryAppId,
          accountAppId: leg.accountAppId,
          amount: leg.amount,
          description: sharedText === null ? leg.description : "",
        }))
      : [],
  );
  const isTransferGroup = groupKind === "transfer" && group !== null;
  const [fromLines, setFromLines] = useState<MoneyLine[]>(
    isTransferGroup
      ? group.filter((leg) => typeOfLeg(leg) === "TRANSFER_OUT").map((leg, i) => asLine(leg, i + 1))
      : [{ key: 1, accountAppId: source?.accountAppId ?? firstAccount, amount: source?.amount ?? null }],
  );
  const [toLines, setToLines] = useState<MoneyLine[]>(
    isTransferGroup
      ? group.filter((leg) => typeOfLeg(leg) === "TRANSFER_IN").map((leg, i) => asLine(leg, i + 101))
      : [{ key: 101, accountAppId: null, amount: null }],
  );
  const [fees, setFees] = useState<FeeLine[]>(
    isTransferGroup
      ? group
          .filter((leg) => !isTransfer(typeOfLeg(leg) ?? "EXPENSE"))
          .map((leg, i) => ({
            ...asLine(leg, i + 201),
            categoryAppId: leg.categoryAppId,
            description: leg.description === outLeg?.description ? "" : leg.description,
          }))
      : [],
  );
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);
  /** Save was pressed once: empty fields show their message from then on, and update as they are filled. */
  const [tried, setTried] = useState(false);

  // a transfer leg keeps its type; a plain row picks from its mode's types
  const modeTypes: readonly TransactionType[] =
    editingType && isTransfer(editingType) ? [editingType] : entryModes[mode];
  // a row keeps the category it has; a new pick is an active one that is not a group (its children are offered)
  const kept = (c: Category) => c.appId === source?.categoryAppId || groupCategories.has(c.appId);
  const categoryChoices = treeOrder(
    lookups.categories.filter((c) => modeTypes.includes(c.type) && (kept(c) || (c.active && !isGroup(c, lookups.categories)))),
  );
  const parentName = (c: Category) => (c.parentAppId ? categoryById.get(c.parentAppId)?.name : undefined);
  const suggestion = suggestCategory(description, lookups.categories, modeTypes, lookups.learned);
  const often = mostUsed(lookups.categories, lookups.useCount, modeTypes);
  const currency: Currency = (accountAppId && accountById.get(accountAppId)?.currency) || "IDR";
  const currencyOf = (id: string | null) => (id ? accountById.get(id)?.currency : undefined);
  /** Categories a transfer fee may take: active expenses, and the ones its fees already have. */
  const feeCategories = treeOrder(
    lookups.categories.filter((c) => c.type === "EXPENSE" && (groupCategories.has(c.appId) || (c.active && !isGroup(c, lookups.categories)))),
  );

  function pickCategory(id: string | null) {
    setCategoryAppId(id);
    setCategoryTouched(true);
  }

  function changeDescription(value: string) {
    setDescription(value);
    if (categoryTouched) return;
    const next = suggestCategory(value, lookups.categories, modeTypes, lookups.learned);
    if (next) setCategoryAppId(next.appId);
  }

  function changeMode(next: EntryMode) {
    setMode(next);
    setResult(null);
    if (!entryModes[next].some((type) => type === categoryById.get(categoryAppId ?? "")?.type)) {
      setCategoryAppId(null);
      setCategoryTouched(false);
    }
    if (next === "TRANSFER") {
      setSplit(false);
      setFromLines((lines) =>
        lines.length === 1 && lines[0]!.appId === undefined ? [{ ...lines[0]!, accountAppId, amount: amount ?? lines[0]!.amount }] : lines,
      );
    }
  }

  function startSplit() {
    setSplit(true);
    setLines([
      { key: 1, categoryAppId, accountAppId, amount, description: "" },
      { key: 2, categoryAppId: null, accountAppId, amount: null, description: "" },
    ]);
  }

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((all) => all.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  // Checked on the device before anything is sent (owner 2026-12-05): what would fail on the server
  // shows next to its field at once. The server checks the same again.
  const isTransferForm = mode === "TRANSFER" && !editing;
  const transfer = transferCheck(fromLines, toLines, fees, currencyOf);
  const localIssues: Record<string, keyof typeof t.errors> = {};
  if (!linked) {
    if (!date) localIssues.date = "date";
    if (isTransferForm) {
      for (const [key, reason] of Object.entries(transfer.issues)) localIssues[key] = reason;
    } else if (split) {
      for (const line of lines) {
        if (!line.categoryAppId) localIssues[`line.${line.key}.category`] = "pickCategory";
        if (!line.accountAppId) localIssues[`line.${line.key}.account`] = "pickAccount";
        if (!line.amount || line.amount <= 0) localIssues[`line.${line.key}.amount`] = "amount";
      }
    } else {
      if (!accountAppId) localIssues.accountAppId = "pickAccount";
      if (!categoryAppId) localIssues.categoryAppId = "pickCategory";
      if (!amount || amount <= 0) localIssues.amount = "amount";
    }
  }
  const blocked = Object.keys(localIssues).length > 0;

  /** The text for a field's error: the device's check once Save was pressed, else the server's reason. */
  function errorFor(field: string): string | undefined {
    const local = tried ? localIssues[field] : undefined;
    if (local) return t.errors[local];
    const reasons = fields[field];
    if (!reasons?.length) return undefined;
    if (field === "amountIn" && reasons.includes("same")) return t.errors.sameAmount;
    if (field === "to" && reasons.includes("unbalanced")) return t.errors.unbalanced;
    if (field === "to" && reasons.includes("currencies")) return t.errors.currencies;
    if (field === "to" && reasons.includes("tooMany")) return t.errors.tooMany;
    if (field === "toAccountAppId" && reasons.includes("same")) return t.errors.same;
    const known = reasons.find((r): r is keyof typeof t.errors => r in t.errors);
    if (known) return t.errors[known];
    if (field === "date") return t.errors.date;
    if (field.startsWith("amount")) return t.errors.amount;
    return errors.VALIDATION;
  }

  function finish(saved: ActionResult<Saved>, message: string) {
    setResult(saved);
    if (!saved.ok) return;
    toast.add({ title: message, type: "success" });
    onDone(saved.data.appIds);
  }

  /** The transfer's lines as sent: the worked-out side filled in, blanks as "" and 0 for the schema to name. */
  function transferPayload() {
    const { from, to } = effectiveTransfer(fromLines, toLines, currencyOf);
    const send = (line: MoneyLine) => ({
      appId: line.appId,
      accountAppId: line.accountAppId ?? "",
      amount: line.amount ?? 0,
      description: line.description ?? "",
    });
    return {
      from: from.map(send),
      to: to.map(send),
      fees: fees.map((fee) => ({ ...send(fee), categoryAppId: fee.categoryAppId ?? "" })),
    };
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setTried(true);
    if (blocked) {
      // nothing goes to the server; the first field to fix gets the focus once its message shows
      const form = event.currentTarget as HTMLFormElement;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"], [data-problem="true"]')?.focus());
      return;
    }
    const base = { date, person, description };
    // a plain entry shows in the list at once and saves in the background (docs/17-PERFORMANCE.md #2)
    const plainEdit = editing && target.kind === "edit" && target.legCount === 1 && !linked;
    const plainNew = !editing && !group && mode !== "TRANSFER" && !split;
    const day = parseDay(date);
    if (onBackground && day && (plainEdit || plainNew)) {
      const values = {
        ...base,
        categoryAppId: categoryAppId ?? "",
        accountAppId: accountAppId ?? "",
        amount: amount ?? 0,
        recurringAppId,
        debtAppId,
        analyticsAccountAppId: analytics,
      };
      const draft: Transaction = {
        ...values,
        appId: editing?.appId ?? `pending-${crypto.randomUUID()}`,
        date: day,
        description: description.trim(),
        groupId: null,
        sourceType: null,
        sourceAppId: null,
        updatedAt: null,
      };
      if (editing && target.kind === "edit") {
        const savedDate = target.savedDate ?? editing.date;
        onBackground(draft, () => updateTransaction(editing.appId, values, savedDate), { kind: "edit", entry: draft, legCount: 1, savedDate }, t.saved);
      } else {
        onBackground(draft, () => createTransaction(values), { kind: "copy", entry: draft, keepDate: true, keepLinks: true }, t.saved);
      }
      return;
    }
    startTransition(async () => {
      if (group && groupKind === "transfer" && outLeg && inLeg) {
        return finish(
          await updateTransfer(outLeg.groupId ?? "", {
            ...base,
            ...transferPayload(),
            outCategoryAppId: outLeg.categoryAppId,
            inCategoryAppId: inLeg.categoryAppId,
          }),
          t.saved,
        );
      }
      if (group && groupKind === "split") {
        return finish(
          await updateSplit(group[0]!.groupId ?? "", {
            ...base,
            lines: lines.map((line) => ({
              appId: line.appId,
              categoryAppId: line.categoryAppId ?? "",
              accountAppId: line.accountAppId ?? "",
              amount: line.amount ?? 0,
              description: line.description,
            })),
          }),
          t.saved,
        );
      }
      if (editing) {
        return finish(
          await updateTransaction(
            editing.appId,
            {
              ...base,
              categoryAppId: categoryAppId ?? "",
              accountAppId: accountAppId ?? "",
              amount: amount ?? 0,
              recurringAppId,
              debtAppId,
              analyticsAccountAppId: analytics,
            },
            target.kind === "edit" ? (target.savedDate ?? editing.date) : editing.date,
          ),
          t.saved,
        );
      }
      if (mode === "TRANSFER") {
        const outCategory = transferCategory(lookups.categories, "TRANSFER_OUT");
        const inCategory = transferCategory(lookups.categories, "TRANSFER_IN");
        return finish(
          await createTransfer({
            ...base,
            ...transferPayload(),
            outCategoryAppId: outCategory ?? "",
            inCategoryAppId: inCategory ?? "",
          }),
          t.saved,
        );
      }
      if (split) {
        return finish(
          await createSplit({
            ...base,
            lines: lines.map((line) => ({
              categoryAppId: line.categoryAppId ?? "",
              accountAppId: line.accountAppId ?? "",
              amount: line.amount ?? 0,
              description: line.description,
            })),
          }),
          t.saved,
        );
      }
      return finish(
        await createTransaction({
          ...base,
          categoryAppId: categoryAppId ?? "",
          accountAppId: accountAppId ?? "",
          amount: amount ?? 0,
          recurringAppId,
          debtAppId,
          analyticsAccountAppId: analytics,
        }),
        t.saved,
      );
    });
  }

  const descriptionField = (
    <Field id="tx-description" label={t.description}>
      <Input
        id="tx-description"
        value={description}
        onChange={(e) => changeDescription(e.target.value)}
        disabled={linked}
        maxLength={200}
        autoComplete="off"
      />
    </Field>
  );
  // links belong to one row: a transfer takes none, and a split's lines are not linked from this form
  const showLinks = mode !== "TRANSFER" && !split && !(editingType && isTransfer(editingType));
  const linkFields = [
    { id: "tx-recurring", label: t.bill, value: recurringAppId, onChange: setRecurringAppId, rows: lookups.bills },
    { id: "tx-debt", label: t.debt, value: debtAppId, onChange: setDebtAppId, rows: lookups.debts },
    {
      id: "tx-analytics",
      label: t.analytics,
      value: analytics,
      onChange: (next: string | null) => {
        setAnalyticsAppId(next);
        setAnalyticsTouched(true);
      },
      rows: lookups.analytics,
      error: errorFor("analyticsAccountAppId"),
    },
  ];
  const canSplit = !editing && mode !== "TRANSFER" && !split;

  function remove() {
    const row = editing ?? group?.[0];
    if (!row) return;
    const savedDate = target.kind === "edit" ? (target.savedDate ?? row.date) : row.date;
    startTransition(async () => finish(await deleteTransaction(row.appId, savedDate), t.deleted));
  }
  const legCount = group ? group.length : target.kind === "edit" ? target.legCount : 1;

  const accountChoices = activeAccounts.map((a) => ({ value: a.appId, label: a.name, detail: a.currency }));
  const categorySelect = (id: string, value: string | null, onChange: (v: string | null) => void, error?: string) => (
    <ChoiceSelect<string | null>
      id={id}
      search={common.listSearch}
      value={value}
      onValueChange={onChange}
      disabled={linked}
      placeholder={t.category}
      choices={categoryChoices.map((c) => ({
        value: c.appId,
        label: c.name,
        icon: <CategoryIcon category={c} />,
        // the group it sits under, so "Fuel" reads as Transportation's
        detail: modeTypes.length > 1 ? types[c.type] : parentName(c),
      }))}
      {...describedBy(id, error)}
    />
  );
  const splitTotal = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{editing || group ? t.edit : (target.kind === "copy" && target.title) || t.add}</SheetTitle>
        {target.kind === "copy" && target.note && <SheetDescription>{target.note}</SheetDescription>}
        {groupKind && <SheetDescription>{groupKind === "transfer" ? t.groupEditTransfer : t.groupEditSplit}</SheetDescription>}
        {group && lookups.debug && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs text-muted-foreground">
            <dt>group_id</dt>
            <dd className="break-all">{group[0]!.groupId}</dd>
          </dl>
        )}
        {linked && <SheetDescription>{t.linkedLog}</SheetDescription>}
        {editing?.sourceType && editing.sourceAppId && <OpenLog sourceType={editing.sourceType} sourceAppId={editing.sourceAppId} />}
        {editing && !linked && target.kind === "edit" && target.legCount > 1 && (
          <SheetDescription>{t.legEdit}</SheetDescription>
        )}
        {editing && lookups.debug && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs text-muted-foreground">
            <dt>app_id</dt>
            <dd className="break-all">{editing.appId}</dd>
            {editing.groupId && (
              <>
                <dt>group_id</dt>
                <dd className="break-all">{editing.groupId}</dd>
              </>
            )}
            {editing.sourceType && (
              <>
                <dt>{editing.sourceType}</dt>
                <dd className="break-all">{editing.sourceAppId}</dd>
              </>
            )}
          </dl>
        )}
      </SheetHeader>

      <div className="flex flex-col gap-4 px-6">
        {!editing && !group && (
          <Tabs value={mode} onValueChange={(value) => changeMode(value as EntryMode)}>
            <TabsList className="w-full">
              {modes.map((m) => (
                <TabsTrigger key={m} value={m}>
                  {t.modes[m]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}

        {mode === "TRANSFER" && !editing ? (
          <TransferFields
            from={fromLines}
            to={toLines}
            fees={fees}
            setFrom={setFromLines}
            setTo={setToLines}
            setFees={setFees}
            accountChoices={accountChoices}
            feeCategories={feeCategories}
            currencyOf={currencyOf}
            check={transfer}
            showAll={tried}
            lookups={lookups}
            text={text}
          />
        ) : split ? (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-medium">{t.split}</legend>
            <p className="text-xs text-muted-foreground">{t.splitHint}</p>
            <ol className="flex flex-col divide-y rounded-xl border">
              {lines.map((line, index) => (
                <li key={line.key} className="flex flex-col gap-3 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">{t.line.replace("{n}", String(index + 1))}</span>
                    {lines.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${t.removeLine} ${index + 1}`}
                        onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}
                      >
                        <XIcon />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {categorySelect(
                      `line-${line.key}-category`,
                      line.categoryAppId,
                      (v) => updateLine(line.key, { categoryAppId: v }),
                      errorFor(`line.${line.key}.category`),
                    )}
                    <ChoiceSelect<string | null>
                      id={`line-${line.key}-account`}
                      search={common.listSearch}
                      aria-label={t.account}
                      value={line.accountAppId}
                      onValueChange={(v) => updateLine(line.key, { accountAppId: v })}
                      aria-invalid={errorFor(`line.${line.key}.account`) ? true : undefined}
                      aria-describedby={errorFor(`line.${line.key}.account`) ? `line-${line.key}-error` : undefined}
                      placeholder={t.account}
                      choices={accountChoices}
                    />
                    <Input
                      aria-label={t.description}
                      placeholder={t.description}
                      value={line.description}
                      onChange={(e) => updateLine(line.key, { description: e.target.value })}
                      maxLength={200}
                    />
                    <AmountInput
                      id={`line-${line.key}-amount`}
                      aria-label={t.amount}
                      placeholder={t.amount}
                      value={line.amount}
                      onValueChange={(v) => updateLine(line.key, { amount: v })}
                      aria-invalid={errorFor(`line.${line.key}.amount`) ? true : undefined}
                      aria-describedby={errorFor(`line.${line.key}.amount`) ? `line-${line.key}-error` : undefined}
                      currency={(line.accountAppId && accountById.get(line.accountAppId)?.currency) || "IDR"}
                      format={lookups.format}
                      invalidText={common.calculatorInvalid}
                      resultText={common.calculatorResult}
                      calculator={common.calculator}
                    />
                  </div>
                  {[`line.${line.key}.category`, `line.${line.key}.account`, `line.${line.key}.amount`].some((k) => errorFor(k)) && (
                    <p id={`line-${line.key}-error`} className="text-xs text-destructive">
                      {[`line.${line.key}.category`, `line.${line.key}.account`, `line.${line.key}.amount`]
                        .map((k) => errorFor(k))
                        .filter(Boolean)
                        .join(" ")}
                    </p>
                  )}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={lines.length >= 20}
                onClick={() =>
                  setLines((all) => [
                    ...all,
                    { key: Math.max(...all.map((l) => l.key)) + 1, categoryAppId: null, accountAppId, amount: null, description: "" },
                  ])
                }
              >
                <PlusIcon /> {t.addLine}
              </Button>
              <span className="text-sm tabular-nums text-muted-foreground">
                <SenText format={lookups.format}>{t.splitTotal.replace("{amount}", formatMoney(splitTotal, currency, lookups.format))}</SenText>
              </span>
            </div>
            {fields.lines && (
              <p role="alert" className="text-xs text-destructive">
                {errors.VALIDATION}
              </p>
            )}
          </fieldset>
        ) : (
          <>
            {/* what was paid, then what for: the description fills in the category under it (owner 2026-12-08) */}
            <Field id="tx-amount" label={t.amount} error={errorFor("amount")}>
              <AmountInput
                id="tx-amount"
                value={amount}
                onValueChange={setAmount}
                currency={currency}
                format={lookups.format}
                invalidText={common.calculatorInvalid}
                resultText={common.calculatorResult}
                calculator={common.calculator}
                {...describedBy("tx-amount", errorFor("amount"))}
              />
            </Field>
            {descriptionField}
            <Field id="tx-category" label={t.category} error={errorFor("categoryAppId")}>
              {categorySelect("tx-category", categoryAppId, pickCategory, errorFor("categoryAppId"))}
              {!linked && (
                <CategoryChips
                  suggestion={suggestion && suggestion.appId !== categoryAppId ? suggestion : null}
                  often={often.filter((c) => c.appId !== categoryAppId && c.appId !== suggestion?.appId)}
                  onPick={pickCategory}
                  t={t}
                />
              )}
            </Field>
            <Field id="tx-account" label={t.account} error={errorFor("accountAppId")}>
              <ChoiceSelect<string | null>
                id="tx-account"
                search={common.listSearch}
                value={accountAppId}
                onValueChange={setAccountAppId}
                disabled={linked}
                placeholder={t.account}
                choices={accountChoices}
                {...describedBy("tx-account", errorFor("accountAppId"))}
              />
              {!linked && (
                <QuickPicks
                  label={t.mostUsed}
                  items={mostUsedAccounts(activeAccounts, lookups.accountUse).filter((a) => a.appId !== accountAppId)}
                  onPick={setAccountAppId}
                />
              )}
            </Field>
          </>
        )}

        {(split || (mode === "TRANSFER" && !editing)) && descriptionField}

        <div className="grid grid-cols-2 gap-4">
          <Field id="tx-date" label={t.date} error={errorFor("date")}>
            <DateField
              id="tx-date"
              value={date}
              onChange={setDate}
              disabled={linked}
              locale={lookups.locale}
              common={common}
              {...describedBy("tx-date", errorFor("date"))}
            />
          </Field>
          <Field id="tx-person" label={t.person}>
            <ChoiceSelect
              id="tx-person"
              value={person}
              onValueChange={setPerson}
              disabled={linked}
              choices={persons.map((p) => ({ value: p, label: people[p] }))}
            />
          </Field>
        </div>

        {/* everything past the core fields waits under More (owner 2026-12-08, audit 011) */}
        {(showLinks || canSplit) && (
          <Collapsible defaultOpen={moreOpen} className="flex flex-col gap-4">
            <CollapsibleTrigger
              render={<Button type="button" variant="ghost" className="-ml-2 self-start text-muted-foreground data-[panel-open]:[&_svg]:rotate-180" />}
            >
              <ChevronDownIcon className="transition-transform" /> {t.moreFields}
            </CollapsibleTrigger>
            <CollapsibleContent className="flex flex-col gap-4">
              {showLinks &&
                linkFields.map((link) => (
                  <Field key={link.id} id={link.id} label={link.label} error={link.error}>
                    <ChoiceSelect<string | null>
                      id={link.id}
                      search={common.listSearch}
                      value={link.value}
                      onValueChange={link.onChange}
                      disabled={linked}
                      choices={[
                        { value: null, label: common.none },
                        // a closed one stays listed while the entry is linked to it
                        ...link.rows
                          .filter((row) => row.active || row.appId === link.value)
                          .map((row) => ({ value: row.appId, label: row.name })),
                      ]}
                      {...describedBy(link.id, link.error)}
                    />
                  </Field>
                ))}
              {canSplit && (
                <Button type="button" variant="outline" className="self-start" onClick={startSplit}>
                  <PlusIcon /> {t.startSplit}
                </Button>
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {mode === "TRANSFER" && !editing && (
          <TransferSummary
            from={fromLines}
            to={toLines}
            fees={fees}
            check={transfer}
            showAll={tried}
            currencyOf={currencyOf}
            serverError={errorFor}
            lookups={lookups}
            text={text}
          />
        )}

        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>

      {!linked && (
        <SheetFooter className="flex-row flex-wrap items-center justify-between">
          {confirming && (editing || group) ? (
            <div role="alertdialog" aria-labelledby="tx-confirm" className="flex w-full flex-col gap-3 rounded-xl border p-3">
              <p id="tx-confirm" className="text-sm">
                {legCount > 1 ? t.confirmDeleteGroup.replace("{count}", String(legCount)) : t.confirmDelete}{" "}
                <span className="text-muted-foreground">{t.confirmDeleteHint}</span>
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
                  {pending ? common.deleting : common.delete}
                </Button>
                <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
                  {common.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <Button type="submit" disabled={pending}>
                {pending ? common.saving : common.save}
              </Button>
              {(editing || group) && (
                <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirming(true)}>
                  <Trash2Icon /> {common.delete}
                </Button>
              )}
            </>
          )}
        </SheetFooter>
      )}
    </form>
  );
}

/** The fixed transfer category of this type, or else the first active one. */
function transferCategory(categories: Category[], type: "TRANSFER_OUT" | "TRANSFER_IN"): string | null {
  const fixedName = type === "TRANSFER_OUT" ? "Transfer Out" : "Transfer In";
  return (
    categories.find((c) => c.name === fixedName && c.active)?.appId ??
    categories.find((c) => c.type === type && c.active)?.appId ??
    null
  );
}

function CategoryChips({
  suggestion,
  often,
  onPick,
  t,
}: {
  suggestion: Category | null;
  often: Category[];
  onPick: (id: string) => void;
  t: TransactionsText["t"];
}) {
  if (!suggestion && often.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {suggestion && <QuickPicks label={t.suggested} items={[suggestion]} onPick={onPick} />}
      <QuickPicks label={t.mostUsed} items={often} onPick={onPick} />
    </div>
  );
}

/** A labelled row of quick picks under a field: suggested or most used categories and accounts. */
function QuickPicks({ label, items, onPick }: { label: string; items: { appId: string; name: string }[]; onPick: (id: string) => void }) {
  if (items.length === 0) return null;
  // small badges, not buttons (owner, 2026-12-05): a quick pick should not look like an action.
  // 24 px tall; the ::after takes the tap area to 44 px tall (DESIGN.md §10) without widening it.
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3 text-xs text-muted-foreground">
      <span>{label}</span>
      {items.map((item) => (
        <Badge
          key={item.appId}
          variant="outline"
          render={<button type="button" onClick={() => onPick(item.appId)} />}
          className="relative h-6 px-2.5 outline-none after:absolute after:-inset-y-3 after:inset-x-0 hover:bg-muted"
        >
          {item.name}
        </Badge>
      ))}
    </div>
  );
}
