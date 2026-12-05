"use client";

import { useMemo, useState, useTransition } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  MinusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TagsIcon,
  Trash2Icon,
} from "lucide-react";
import { cn } from "cn";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { FormSheetContent, useDevice } from "@/components/device";
import { Sheet, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { ChoiceSelect } from "@/components/choice-select";
import { describedBy, Field, fieldErrorsOf } from "@/components/form-field";
import type { ActionResult } from "@/lib/action-result";
import { transactionTypes, type TransactionType } from "@/lib/domain";
import type { Messages } from "@/lib/i18n/messages";
import { deleteCategory, saveCategory, setCategoryActive } from "./category.actions";
import { defaultFlags, isFixed, normalizeKeyword, type Category } from "./category.rules";
import { EmptyState } from "@/components/states";

// Settings → Categories (docs/02-DESIGN.md §3.9, Q96). On a computer a table (owner, 2026-12-05): name,
// type, keywords, the two report switches and how many entries use it, sortable, with a search and a
// type filter, and a ⋯ menu per row (edit, deactivate, delete). On a phone the list grouped by type; a
// tap opens the same sheet, which also has deactivate and delete. Delete is offered only for a category
// no entry uses; the server also checks bills and budgets and answers LINKED.

export interface CategoriesText {
  t: Messages["categories"];
  common: Messages["common"];
  types: Messages["transactionTypes"];
  errors: Messages["errors"];
}

type SortKey = "name" | "type" | "used";

export function CategoriesPanel({
  categories,
  usage,
  heading,
  text,
}: {
  categories: Category[];
  /** Entries per category app_id (the ledger). */
  usage: Record<string, number>;
  /** The page title and description: Add sits beside them, as on Accounts (antislop audit 004 #2). */
  heading: { title: string; description: string };
  text: CategoriesText;
}) {
  const { t, common } = text;
  const phone = useDevice() === "phone";
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  // deleted rows leave at once; the page's fresh list follows a moment later
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const present = categories.filter((c) => !gone.has(c.appId));
  const inactiveCount = present.filter((c) => !c.active).length;
  const shown = present.filter((c) => showInactive || c.active);
  const used = (c: Category) => usage[c.appId] ?? 0;

  const inactiveSwitch = inactiveCount > 0 && (
    <label className="flex items-center gap-2 self-start text-sm">
      <Switch checked={showInactive} onCheckedChange={setShowInactive} />
      {common.showInactive} ({inactiveCount})
    </label>
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold">{heading.title}</h1>
          <p className="text-sm text-muted-foreground">{heading.description}</p>
        </div>
        <Button onClick={() => setEditing("new")} className="shrink-0">
          <PlusIcon /> {t.add}
        </Button>
      </header>

      {present.length === 0 ? (
        <EmptyState icon={<TagsIcon />} caption={t.empty} />
      ) : phone ? (
        <>
          {inactiveSwitch}
          <GroupedList categories={shown} used={used} text={text} onOpen={setEditing} />
        </>
      ) : (
        <CategoryTable
          categories={shown}
          used={used}
          text={text}
          inactiveSwitch={inactiveSwitch}
          onOpen={setEditing}
          onDelete={setToDelete}
        />
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <FormSheetContent className="sm:max-w-md">
          {editing !== null && (
            <CategoryForm
              key={editing === "new" ? "new" : editing.appId}
              category={editing === "new" ? null : editing}
              used={editing === "new" ? 0 : used(editing)}
              text={text}
              onDone={() => setEditing(null)}
              onDelete={(category) => {
                setEditing(null);
                setToDelete(category);
              }}
            />
          )}
        </FormSheetContent>
      </Sheet>

      <DeleteCategory
        key={toDelete?.appId ?? "none"}
        category={toDelete}
        text={text}
        onClose={() => setToDelete(null)}
        onDeleted={(appId) => setGone((before) => new Set(before).add(appId))}
      />
    </div>
  );
}

/** The phone: one list per type; a row opens the sheet. */
function GroupedList({
  categories,
  used,
  text,
  onOpen,
}: {
  categories: Category[];
  used: (c: Category) => number;
  text: CategoriesText;
  onOpen: (c: Category) => void;
}) {
  const { t, common, types } = text;
  return (
    <div className="flex flex-col gap-6">
      {transactionTypes.map((type) => {
        const ofType = categories.filter((c) => c.type === type);
        if (ofType.length === 0) return null;
        return (
          <section key={type} className="flex flex-col gap-2" aria-labelledby={`type-${type}`}>
            <h2 id={`type-${type}`} className="text-sm font-medium">
              {types[type]}
            </h2>
            <ul className="flex flex-col divide-y rounded-xl border">
              {ofType.map((category) => (
                <li key={category.appId}>
                  <button
                    type="button"
                    onClick={() => onOpen(category)}
                    className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2 text-sm">
                        <span className={category.active ? "" : "text-muted-foreground"}>{category.name}</span>
                        {isFixed(category.name) && <Badge variant="outline">{t.fixed}</Badge>}
                        {!category.active && <Badge variant="secondary">{common.inactive}</Badge>}
                      </span>
                      {category.keywords.length > 0 && (
                        <span className="truncate text-xs text-muted-foreground">
                          {t.keywordsLabel} {category.keywords.join(", ")}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {t.usedCount.replace("{count}", String(used(category)))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** A yes or no cell: an icon, and the word for screen readers. */
function Flag({ on, text }: { on: boolean; text: CategoriesText }) {
  return (
    <span className={cn("inline-flex items-center", !on && "text-muted-foreground")}>
      {on ? <CheckIcon className="size-4" aria-hidden /> : <MinusIcon className="size-4" aria-hidden />}
      <span className="sr-only">{on ? text.t.yes : text.t.no}</span>
    </span>
  );
}

function SortHead({
  id,
  label,
  sort,
  onSort,
  className,
}: {
  id: SortKey;
  label: string;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === id;
  return (
    <TableHead className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(id)}
        className="-mx-1 inline-flex items-center gap-1 rounded-md px-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
        {active && (sort.dir === "asc" ? <ArrowUpIcon className="size-3.5" /> : <ArrowDownIcon className="size-3.5" />)}
      </button>
    </TableHead>
  );
}

/** The computer: search, type filter, a sortable table, a ⋯ menu per row. */
function CategoryTable({
  categories,
  used,
  text,
  inactiveSwitch,
  onOpen,
  onDelete,
}: {
  categories: Category[];
  used: (c: Category) => number;
  text: CategoriesText;
  inactiveSwitch: React.ReactNode;
  onOpen: (c: Category) => void;
  onDelete: (c: Category) => void;
}) {
  const { t, common, types, errors } = text;
  const [search, setSearch] = useState("");
  const [type, setType] = useState<TransactionType | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "type", dir: "asc" });
  const [pending, startTransition] = useTransition();

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const order = (c: Category) => transactionTypes.indexOf(c.type);
    const sign = sort.dir === "asc" ? 1 : -1;
    return categories
      .filter(
        (c) =>
          (type === null || c.type === type) &&
          (needle === "" || c.name.toLowerCase().includes(needle) || c.keywords.some((k) => k.includes(needle))),
      )
      .sort((a, b) => {
        const byName = a.name.localeCompare(b.name);
        if (sort.key === "name") return sign * byName;
        if (sort.key === "used") return sign * (used(a) - used(b)) || byName;
        return sign * (order(a) - order(b)) || byName;
      });
  }, [categories, search, type, sort, used]);

  function onSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "used" ? "desc" : "asc" }));
  }

  function setActive(category: Category, active: boolean) {
    startTransition(async () => {
      const result = await setCategoryActive(category.appId, active);
      toast.add(
        result.ok
          ? { title: common.saved, type: "success" }
          : { title: errors[result.error.code] ?? errors.STORAGE, type: "error" },
      );
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className="pl-9"
          />
        </div>
        <ChoiceSelect
          id="category-type-filter"
          aria-label={t.type}
          value={type}
          onValueChange={setType}
          className="w-44"
          choices={[{ value: null, label: t.allTypes }, ...transactionTypes.map((value) => ({ value, label: types[value] }))]}
        />
        {inactiveSwitch}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border px-4 py-6 text-sm text-muted-foreground">{t.noMatch}</p>
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <SortHead id="name" label={t.name} sort={sort} onSort={onSort} />
                <SortHead id="type" label={t.type} sort={sort} onSort={onSort} />
                <TableHead className="hidden xl:table-cell">{t.keywords}</TableHead>
                <TableHead className="text-center">{t.inReportsShort}</TableHead>
                <TableHead className="text-center">{t.inWealthShort}</TableHead>
                <SortHead id="used" label={t.used} sort={sort} onSort={onSort} className="text-right" />
                <TableHead className="w-10">
                  <span className="sr-only">{t.actions}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((category) => {
                const fixed = isFixed(category.name);
                const count = used(category);
                return (
                  <TableRow key={category.appId} className="cursor-pointer" onClick={() => onOpen(category)}>
                    <TableCell>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={cn("font-medium", !category.active && "text-muted-foreground")}>{category.name}</span>
                        {fixed && <Badge variant="outline">{t.fixed}</Badge>}
                        {!category.active && <Badge variant="secondary">{common.inactive}</Badge>}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{types[category.type]}</TableCell>
                    <TableCell className="hidden max-w-64 xl:table-cell">
                      <span className="block truncate text-muted-foreground" title={category.keywords.join(", ")}>
                        {category.keywords.join(", ")}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Flag on={category.inReports} text={text} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Flag on={category.inWealth} text={text} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{count}</TableCell>
                    <TableCell>
                      <span onClick={(event) => event.stopPropagation()} className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t.menu.replace("{name}", category.name)}
                                className="-my-1.5"
                                disabled={pending}
                              />
                            }
                          >
                            <MoreHorizontalIcon />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuGroup>
                              <DropdownMenuItem onClick={() => onOpen(category)}>
                                <PencilIcon /> {t.edit}
                              </DropdownMenuItem>
                              {!fixed && (
                                <DropdownMenuItem onClick={() => setActive(category, !category.active)}>
                                  {category.active ? <EyeOffIcon /> : <EyeIcon />}
                                  {category.active ? common.deactivate : common.activate}
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuGroup>
                            {!fixed && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuGroup>
                                  <DropdownMenuItem variant="destructive" disabled={count > 0} onClick={() => onDelete(category)}>
                                    <Trash2Icon /> {common.delete}
                                  </DropdownMenuItem>
                                </DropdownMenuGroup>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

/** Asks before deleting. A LINKED answer (an entry, a bill or a budget uses it) says what to do instead. */
function DeleteCategory({
  category,
  text,
  onClose,
  onDeleted,
}: {
  category: Category | null;
  text: CategoriesText;
  onClose: () => void;
  onDeleted: (appId: string) => void;
}) {
  const { t, common, errors } = text;
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  function run() {
    if (!category) return;
    startTransition(async () => {
      const result = await deleteCategory(category.appId);
      if (result.ok) {
        toast.add({ title: common.deleted, type: "success" });
        onDeleted(category.appId);
        onClose();
        return;
      }
      const links = result.error.details as { entries?: number; bills?: number; budgets?: number } | undefined;
      setProblem(
        result.error.code === "LINKED" && links
          ? t.inUse
              .replace("{name}", category.name)
              .replace("{entries}", String(links.entries ?? 0))
              .replace("{bills}", String(links.bills ?? 0))
              .replace("{budgets}", String(links.budgets ?? 0))
          : (errors[result.error.code] ?? errors.STORAGE),
      );
    });
  }

  return (
    <AlertDialog open={category !== null} onOpenChange={(open) => !open && !pending && onClose()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.deleteTitle.replace("{name}", category?.name ?? "")}</AlertDialogTitle>
          <AlertDialogDescription>{t.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{common.cancel}</AlertDialogCancel>
          <Button variant="destructive" disabled={pending || problem !== null} onClick={run}>
            {pending ? common.deleting : common.delete}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function CategoryForm({
  category,
  used,
  text,
  onDone,
  onDelete,
}: {
  category: Category | null;
  /** Entries that use it: delete is offered only at 0. */
  used: number;
  text: CategoriesText;
  onDone: () => void;
  onDelete: (category: Category) => void;
}) {
  const { t, common, types, errors } = text;
  const fixed = category !== null && isFixed(category.name);
  const [name, setName] = useState(category?.name ?? "");
  const [type, setType] = useState<TransactionType>(category?.type ?? "EXPENSE");
  const [flags, setFlags] = useState(
    category ? { inReports: category.inReports, inWealth: category.inWealth } : defaultFlags("EXPENSE"),
  );
  const [keywords, setKeywords] = useState(category?.keywords.join(", ") ?? "");
  const [result, setResult] = useState<ActionResult<unknown> | null>(null);
  const [pending, startTransition] = useTransition();
  const fields = fieldErrorsOf(result);

  const nameError = fields.name?.includes("taken")
    ? t.errors.taken
    : fields.name?.includes("fixed")
      ? t.errors.fixed
      : fields.name
        ? errors.VALIDATION
        : undefined;
  const clash = result && !result.ok ? (result.error.details as { category?: string; keyword?: string } | undefined) : undefined;
  const keywordError = fields.keywords
    ? clash?.category && clash.keyword
      ? t.errors.keywordTaken.replace("{keyword}", clash.keyword).replace("{category}", clash.category)
      : errors.VALIDATION
    : undefined;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const list = keywords
      .split(/[,\n]/)
      .map(normalizeKeyword)
      .filter((k) => k.length > 0);
    startTransition(async () => {
      const saved = await saveCategory(category?.appId ?? null, { name, type, ...flags, keywords: list });
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: common.saved, type: "success" });
        onDone();
      }
    });
  }

  function toggleActive() {
    if (!category) return;
    startTransition(async () => {
      const saved = await setCategoryActive(category.appId, !category.active);
      setResult(saved);
      if (saved.ok) {
        toast.add({ title: common.saved, type: "success" });
        onDone();
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
      <SheetHeader>
        <SheetTitle>{category ? t.edit : t.add}</SheetTitle>
        {fixed && <SheetDescription>{t.fixedHint}</SheetDescription>}
        {category && !category.active && <SheetDescription>{t.inactiveHint}</SheetDescription>}
      </SheetHeader>
      <div className="flex flex-col gap-4 px-6">
        <Field id="category-name" label={t.name} error={nameError}>
          <Input
            id="category-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
            disabled={fixed}
            {...describedBy("category-name", nameError)}
          />
        </Field>
        <Field id="category-type" label={t.type} hint={t.typeHint} error={fields.type ? t.errors.fixed : undefined}>
          <ChoiceSelect
            id="category-type"
            value={type}
            disabled={fixed || category !== null}
            onValueChange={(next) => {
              setType(next);
              if (!category) setFlags(defaultFlags(next));
            }}
            choices={transactionTypes.map((value) => ({ value, label: types[value] }))}
            aria-describedby="category-type-hint"
          />
        </Field>
        <SwitchRow
          id="category-reports"
          label={t.inReports}
          hint={t.inReportsHint}
          checked={flags.inReports}
          onChange={(inReports) => setFlags((f) => ({ ...f, inReports }))}
        />
        <SwitchRow
          id="category-wealth"
          label={t.inWealth}
          hint={t.inWealthHint}
          checked={flags.inWealth}
          onChange={(inWealth) => setFlags((f) => ({ ...f, inWealth }))}
        />
        <Field id="category-keywords" label={t.keywords} hint={t.keywordsHint} error={keywordError}>
          <Input
            id="category-keywords"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="indomaret, alfamart"
            {...describedBy("category-keywords", keywordError, t.keywordsHint)}
          />
        </Field>
        {result && !result.ok && !result.error.details?.fields && (
          <p role="alert" className="text-sm text-destructive">
            {errors[result.error.code] ?? errors.STORAGE}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap justify-between">
        <Button type="submit" disabled={pending}>
          {pending ? common.saving : common.save}
        </Button>
        {category && !fixed && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={toggleActive}>
              {category.active ? common.deactivate : common.activate}
            </Button>
            {used === 0 && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => onDelete(category)}>
                <Trash2Icon /> {common.delete}
              </Button>
            )}
          </div>
        )}
        {category && !fixed && used > 0 && (
          <p className="w-full text-xs text-muted-foreground">{t.inUseShort.replace("{count}", String(used))}</p>
        )}
      </SheetFooter>
    </form>
  );
}

function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-hint`} />
    </div>
  );
}
